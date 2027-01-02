import {directions,routes as lines} from '../src/busRoutes.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Traffic,type Motorist} from '../src/traffic.ts'
import {busOffset,through} from '../src/busNetwork.ts'
import {opening,stance} from '../src/boarding.ts'
import {boardPlayer,boardable,followService,leaveService} from '../src/passenger.ts'
import {Player} from '../src/motion.ts'
import {surveyWith} from './surveyWith.ts'

const read=(name:string)=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))
const {city,world}=surveyWith('details','signals')
const stopIds=new Set(world.city.items.filter(p=>p.type==='bus_stop').map(p=>p.node))
const roads=new Set(lines.flatMap(s=>s.ways))
const fleet=new Traffic(world),network=fleet.buses
// Trolleybus-only berths take no passengers (qa/trolleybus.spec.ts).
const berths=[...network.stops.values()].flat().filter(b=>b.lines.length)

// Cover passing services and routes that don't win the initial dispatch.
function parked(stop:typeof berths[number],seed=0,operator=network){
  const service=operator.dispatch(stop,seed,true)
  const {lane,at}=stop,{a,u,v}=lane,side=busOffset(lane,at)
  const car:Motorist={lane,at,x:a[0]+u*at-v*side,z:a[1]+v*at+u*side,u,v,seed,service,
    speed:0,cruise:.81,exit:through(lane,service),paint:0,shape:0,metres:0,braking:true}
  const p=new Player(world)
  fleet.cars=[car]
  p.obstacle=fleet.obstacle
  const along=opening(service.coach)
  p.x=car.x+u*along-v*2.3;p.z=car.z+v*along+u*2.3
  p.y=world.ground(p.x,p.z)
  return {p,car,service}
}

test('a barrier across the threshold blocks entry and exit despite clear pavement beyond',()=>{
  for(const id of [1738581416,4281115356]){
    const {p,car,service}=parked(berths.find(b=>b.id===id)!)
    const blocked=(x:number,z:number)=>Math.abs((z-car.z)*car.u-(x-car.x)*car.v-stance(service.coach))<.18
    p.obstacle=blocked
    assert.equal(!!boardable(p,[car]),false)
    p.obstacle=fleet.obstacle
    assert.ok(boardPlayer(p,car))
    p.obstacle=blocked
    assert.equal(leaveService(p),false)
    assert.ok(p.trip&&service.passenger)
    p.obstacle=fleet.obstacle
    assert.ok(leaveService(p))
    assert.ok(!service.passenger&&p.free(p.x,p.z))
  }
})

test('every mapped dispatch can board, depart and either request a downstream stop or recover',()=>{
  const seen=new Set<number>(),ends=new Set<string>()
  let count=0
  for(const stop of berths)for(const seed of stop.lines.keys()){
    const {p,car,service}=parked(stop,seed)
    const {line}=service
    const label=stop.id+'/'+line.ref
    assert.ok(stopIds.has(stop.id)&&(!line.stops.length||line.stops.includes(stop.id)),label)
    assert.ok(p.free(p.x,p.z)&&boardPlayer(p,car),label)
    assert.ok(leaveService(p)&&p.free(p.x,p.z)&&!service.passenger,label)
    assert.ok(boardPlayer(p,car),label)
    seen.add(line.id);count++
    // Start at the last door-closing tick. The driver cannot leave earlier.
    service.remaining=0;service.door=.01
    network.advance(car,.04)
    assert.equal(service.last,stop.id)
    assert.equal(leaveService(p),false)
    if(service.noMoreStops)ends.add(label)
    const origin=p.trip!.origin
    p.place({...city.places[0],p:origin})
    assert.ok(!p.trip&&!service.passenger&&p.free(p.x,p.z),label)
    assert.deepEqual([p.x,p.z],origin)
  }
  assert.deepEqual(seen,new Set(lines.map(s=>s.id)))
  assert.deepEqual([stopIds.size,berths.length,count],[502,124,896])
  // The wider carriageway puts the southbound Bazarna platform within reach.
  assert.deepEqual(berths.find(b=>b.id===1738581410)!.lines.map(l=>l.id).sort(),[12081581,12435161])
  assert.ok(ends.has('13909941498/48')&&ends.has('8271406577/86'),'cycles without another stop')
  assert.ok(ends.has('8254788170/17')&&!ends.has('1738581416/17'),'direction matters on the same service')
  assert.deepEqual(new Set([...ends].filter(k=>/\/(46|93)$/.test(k))),new Set(['8254788187/46','1747386735/93','1026369792/46','1026369792/93']))
  // The ramp from the island now runs toward the roundabout. Neither mapped
  // route from Khortytsia Academy includes the alternative approach via Sichi.
  assert.ok(ends.has('7298412682/38')&&ends.has('7298412682/39'))
  assert.equal(berths.find(s=>s.id===1735563374)?.lines.length,1,"Motorobudivnykiv boarding point")
  assert.equal(ends.size,117)
})

test('the full-width bus path clears mapped buildings on every bus relation',()=>{
  const conflicts=new Set<number>()
  const covered=new Set<number>()
  let lanes=0
  for(const lane of world.signals!.lanes){
    if(!roads.has(lane.road.id))continue
    covered.add(lane.road.id)
    lanes++
    for(let j=0;j<=Math.ceil(lane.len*2);j++){
      const at=Math.min(lane.len,j*.5),side=busOffset(lane,at)
      const x=lane.a[0]+lane.u*at-lane.v*side,z=lane.a[1]+lane.v*at+lane.u*side
      if(world.wall(x,z,1.17))conflicts.add(lane.road.id)
    }
  }
  // Rounded bends split one way into several lanes. Check coverage separately so
  // extra segments cannot mask a road disappearing from the live network.
  assert.equal(covered.size,350)
  assert.equal(lanes,3193)
  assert.deepEqual([...conflicts],[])
})

test('Sobornyi rides via both legs of Bazarna and from both Stalevariv platforms',()=>{
  for(const [id,next,ref] of [
    [1738581401,1738581410,'17'],[1738581410,3048897386,'17'],[3048897386,3048897356,'17'],
    [442086694,1054380481,'46'],[622289924,1012848663,'93']
  ] as const){
    const stop=berths.find(b=>b.id===id)!
    const {p,car,service}=parked(stop,stop.lines.findIndex(l=>l.ref===ref))
    if(ref!=='17'){
      assert.equal(network.departure(stop,id%90000000+1000000000,0).line.ref,ref)
      assert.equal(service.coach,false)
    }
    assert.ok(boardPlayer(p,car))
    for(let i=0;i<6500;i++){
      // Isolate steering from unrelated jams but keep signals, collision
      // hulls and the driver's actual route selection.
      fleet.cars=[car]
      fleet.frame(p,.04)
      followService(p)
      if(service.last!==undefined&&leaveService(p))break
    }
    assert.equal(service.atStop,next,id+' stopped after '+Math.round(car.metres)+' m')
    assert.ok(!p.trip&&p.free(p.x,p.z))
  }
})

test('numbered shuttles share Steelworkers but only 46 continues to Ukraina',()=>{
  const refs=(id:number)=>berths.find(b=>b.id===id)!.lines.map(l=>l.ref).filter(ref=>ref==='46'||ref==='93')
  for(const id of [442086694,622289924])assert.deepEqual(refs(id),['46','93'])
  for(const id of [1054380481,1054380500])assert.deepEqual(refs(id),['46'])
})

test('each departure cycle offers every eligible line, including repeat waves',()=>{
  for(const b of network.starts){
    const seen=new Set<number>()
    for(let i=0;i<b.lines.length;i++){
      const wave=28-b.id%28+i*28
      const s=network.departure(b,b.id%90000000+1000000000+wave*100000000,wave)
      if(s.line.id===-38)assert.ok(s.coach&&!s.trolleybus&&!s.trolley&&!s.shuttle)
      else if(s.line.id<0)assert.ok(s.vehicle&&s.coach===(s.vehicle.body==='Bogdan'))
      seen.add(s.line.id)
    }
    assert.deepEqual(seen,new Set(b.lines.map(l=>l.id)))
  }
})

test('successive rotations alternate the photographed liveries even at a busy stop',()=>{
  for(const [id,ref] of [[442086694,'46'],[622289924,'93']] as const){
    const b=network.starts.find(s=>s.id===id)!
    const vehicle=(wave:number)=>network.departure(b,id%90000000+1000000000+wave*100000000,wave)
    const first=vehicle(0),second=vehicle(28*b.lines.length-id%28)
    assert.equal(first.line.ref,ref)
    assert.equal(second.line,first.line)
    assert.notDeepEqual(first.vehicle,second.vehicle)
    assert.equal(first.vehicle?.name,ref==='93'?'BAZ-2215':'W903')
    assert.equal(second.vehicle?.name,ref==='93'?'Ruta 20':'W903')
    assert.equal(second.vehicle?.band,ref==='46'?0x253891:undefined)
  }
})

test('short visits show both 93 bodies and the two 46 paint schemes',()=>{
  for(const [id,ref,model,band] of [
    [622289924,'93','BAZ-2215',undefined],[1738581407,'93','Ruta 20',undefined],
    [442086694,'46','W903',undefined],[1747406412,'46','W903',0x253891],
    [1054380481,'89','Bogdan A091',undefined],[1054380500,'69','BAZ-A079',0x00a7d2]
  ] as const){
    const b=network.starts.find(b=>b.id===id)!
    const s=network.departure(b,id%90000000+1000000000,0)
    assert.deepEqual([s.line.ref,s.vehicle?.name,s.vehicle?.band],[ref,model,band])
  }
})

test('93 turns for Peremohy and back, 87 continues along Metalurhiv to Velychara',()=>{
  for(const [ref,id,next,turn] of [
    ['93',442086694,1747386735,49038316],['93',1747386741,622289924,1012112835],
    ['87',4126457164,13910002266,162975639],['87',13910002266,1182602769,1010165093]
  ] as const){
    const b=berths.find(stop=>stop.id===id)!
    const {car,p,service}=parked(b,b.lines.findIndex(l=>l.ref===ref))
    assert.ok(boardPlayer(p,car))
    const roads=new Set<number>()
    for(let i=0;i<7500;i++){
      fleet.cars=[car]
      fleet.frame(p,.04)
      followService(p)
      roads.add(car.lane.road.id)
      if(service.outOfService||service.last&&service.atStop&&service.door>=.99)break
    }
    assert.ok(roads.has(turn),id+' via '+[...roads])
    assert.equal(service.atStop,next)
    assert.ok(leaveService(p)&&p.free(p.x,p.z))
  }
})

test('each directed departure reaches exactly the next platform or ends its own segment',()=>{
  const stops=new Map(berths.map(b=>[b.id,b]))
  assert.equal(directions.size,36)
  for(const [id,trips] of directions)for(const trip of trips)for(const [i,node] of trip.entries()){
    const b=stops.get(node)!
    const index=b.lines.findIndex(l=>l.id===id)
    const label=id+' from '+node
    assert.ok(index>=0,label)
    const s=network.dispatch(b,index,true)
    const c={lane:b.lane,at:b.at,speed:0,service:s}
    s.remaining=s.door=0
    network.advance(c,.04)
    const next=trip[i+1]
    assert.equal(s.outOfService,next===undefined,label)
    if(next===undefined)continue
    const visited=new Set<typeof c.lane>()
    let found:number|undefined
    while(s.line.roads.has(c.lane.road.id)&&!visited.has(c.lane)){
      visited.add(c.lane)
      found=network.stops.get(c.lane)?.find(k=>k.at>=c.at&&k.id!==node&&k.lines.includes(s.line))?.id
      if(found)break
      c.lane=through(c.lane,s)
      c.at=0
    }
    assert.equal(found,next,label)
  }
})

test('every trolleybus departure carries a passenger to its next mapped stop',()=>{
  const operator=fleet.trolleys
  const routes=read('trolleyLines') as {id:number;ref:string;stops:number[]}[]
  const expected=new Set(routes.flatMap(r=>r.stops.slice(0,-1).map(id=>r.id+'/'+id)))
  assert.deepEqual(routes.map(r=>r.ref),['2','2','3','3','8','8','9','9','13','13','14','14','25','25'])
  for(const stop of operator.starts)for(const seed of stop.lines.keys()){
    const {p,car,service}=parked(stop,seed,operator)
    const {line}=service,label=line.id+'/'+stop.id
    const next=line.stops[line.stops.indexOf(stop.id)+1]
    assert.ok(expected.delete(label)&&service.trolley&&service.coach&&line.to,label)
    assert.ok(boardPlayer(p,car),label)
    service.remaining=0
    for(let tick=0;tick<8000;tick++){
      fleet.cars=[car]
      fleet.frame(p,.04)
      followService(p)
      if(service.last!==undefined&&leaveService(p))break
    }
    assert.equal(service.atStop,next,label)
    assert.ok(!p.trip&&!service.passenger&&p.free(p.x,p.z),label)
    assert.equal(service.terminal,next===line.stops.at(-1))
    if(service.terminal)assert.ok(!boardable(p,[car]),label)
  }
  assert.equal(expected.size,0)
})

test('the municipal bus carries the player from ZAlK to Metalurhiv, waits for exit and clears the board',()=>{
  const origin=network.starts.find(b=>b.lines.some(l=>l.id===-38))!
  assert.equal(origin.id,4471677093)
  assert.ok(!network.starts.some(b=>b.id===13201059047&&b.lines.some(l=>l.id===-38)))
  const {p,car,service}=parked(origin,origin.lines.findIndex(l=>l.id===-38))
  assert.equal(service.line.ref,'38')
  assert.ok(service.coach&&!service.trolley&&!service.trolleybus)
  assert.ok(fleet.obstacle(car.x+car.u*5.75,car.z+car.v*5.75,.13))
  assert.ok(boardPlayer(p,car))
  for(let i=0;i<4500&&!(service.terminal&&service.door>.99);i++){
    fleet.cars=[car]
    fleet.frame(p,.04)
    followService(p)
    if(service.door>.01)assert.equal(car.speed,0)
  }
  assert.equal(service.atStop,13201059047)
  assert.ok(car.metres>300&&car.metres<360)
  for(let i=0;i<300;i++)network.advance(car,.05)
  assert.equal(service.door,1)
  assert.ok(leaveService(p)&&p.free(p.x,p.z))
  assert.equal(boardable(p,[car]),undefined)
  for(let i=0;i<100;i++)network.advance(car,.05)
  assert.ok(service.outOfService&&!service.door)
})

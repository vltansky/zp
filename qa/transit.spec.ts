import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {Traffic,type Motorist} from '../src/traffic.ts'
import {busOffset,through} from '../src/busNetwork.ts'
import {opening,stance} from '../src/boarding.ts'
import {boardPlayer,boardable,followService,leaveService} from '../src/passenger.ts'
import {Player} from '../src/motion.ts'
import type {City} from '../src/types.ts'

const read=(name:string)=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))
const city:City=read('city')
const stopIds=new Set(city.items.filter(p=>p.type==='bus_stop').map(p=>p.node))
const lines=read('busLines') as {id:number;ways:number[]}[]
const roads=new Set(lines.flatMap(s=>s.ways))
const world=new World({...city,details:read('details'),signals:read('signals')})
const fleet=new Traffic(world),network=fleet.buses
const berths=[...network.stops.values()].flat().filter(b=>b.lines.some(l=>!l.trolleybus))

// Cover passing services and routes that don't win the initial dispatch.
function parked(stop:typeof berths[number],seed=0){
  const service=network.dispatch(stop,seed,true)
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
  // Trolleybuses share the berths but take no passengers (qa/trolleybus.spec.ts).
  for(const stop of berths)for(const seed of stop.lines.filter(l=>!l.trolleybus).keys()){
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
  assert.deepEqual([stopIds.size,berths.length,count],[332,107,183])
  assert.ok(ends.has('13909941498/48')&&ends.has('8271406577/86'),'cycles without another stop')
  assert.ok(ends.has('8254788170/17')&&!ends.has('1738581416/17'),'direction matters on the same service')
  assert.equal(ends.size,39)
})

test('the full-width bus path clears mapped buildings on every bus relation',()=>{
  const conflicts=new Set<number>()
  let lanes=0
  for(const lane of world.signals!.lanes){
    if(!roads.has(lane.road.id))continue
    lanes++
    for(let j=0;j<=Math.ceil(lane.len*2);j++){
      const at=Math.min(lane.len,j*.5),side=busOffset(lane,at)
      const x=lane.a[0]+lane.u*at-lane.v*side,z=lane.a[1]+lane.v*at+lane.u*side
      if(world.wall(x,z,1.17))conflicts.add(lane.road.id)
    }
  }
  assert.equal(lanes,1793)
  assert.deepEqual([...conflicts],[])
})

test('both narrowed sections of Sobornyi carry a passenger to the next stop',()=>{
  for(const [id,next] of [[1738581401,3048897386],[3048897386,3048897356]]){
    const {p,car,service}=parked(berths.find(b=>b.id===id)!)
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

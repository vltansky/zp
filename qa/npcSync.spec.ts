import {cityBus,bulkOf} from '../src/bulk.ts'
import city from '../data/city.json' with {type:'json'}
import {periodVehicle} from '../src/periodFleet.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {carColumns,decode,npcBytes,personColumns} from '../src/cityWire.ts'
import {busLine} from '../src/busNetwork.ts'
import {givers} from '../src/games/givers.ts'
import {npcSync,snapshot} from '../src/npcSync.ts'
import {strides} from '../src/stride.ts'
import type {FootTraffic,Person} from '../src/footTraffic.ts'
import type {World} from '../src/geography.ts'
import {type Motorist,Traffic} from '../src/traffic.ts'

const car=(seed:number,x:number,extra:Partial<Motorist>={}):Motorist=>({lane:undefined as never,exit:undefined as never,at:0,seed,x,z:5,u:1,v:0,
  speed:8,cruise:9,paint:.3,shape:.4,metres:0,braking:true,...extra})
const walker=(seed:number,x:number,extra:Partial<Person>={}):Person=>({edge:{} as never,sign:1,at:0,seed,x,y:2,z:3,heading:1,speed:1.3,
  stride:strides[0],rest:.2,phase:.5,metres:0,pause:0,scale:1,blend:.4,cruise:1.3,...extra})
const world=()=>({signals:{time:0},ground:()=>0}) as unknown as World
const sim=(cars:Motorist[]=[])=>({cars,guests:[]} as unknown as Traffic)
const crowd=(people:Person[]=[])=>({people,guests:[],seconds:0} as unknown as FootTraffic)

test('npc packets decode only with exact row widths, finite values and the size cap',()=>{
  const row=(n:number)=>Array.from({length:n},(_,i)=>i)
  const packet=(extra:object)=>JSON.stringify({type:'npc',seq:1,time:2,cars:[row(carColumns)],people:[row(personColumns)],...extra})
  assert.equal(decode(packet({}))?.type,'npc')
  assert.equal(decode(packet({cars:[[2**32-1,...row(carColumns-1)]]}))?.type,'npc','uint32 seeds')
  for(const bad of [{seq:0},{time:-1},{cars:[row(carColumns-1)]},{people:[row(personColumns+1)]},{cars:[[...row(carColumns-1),2**33]]},
    {cars:Array(65).fill(row(carColumns))},{people:Array(33).fill(row(personColumns))},{cars:'x'}])
    assert.equal(decode(packet(bad)),null,JSON.stringify(bad).slice(0,40))
  assert.ok(packet({}).length<npcBytes)
})

test('every bus stop fits the relay and keeps the waiting pose on followers',()=>{
  const stops=city.items.filter(item=>item.type==='bus_stop')
  assert.ok(stops.length)
  for(const {node} of stops){
    const packet=snapshot(sim(),crowd([walker(1,0,{waiting:10,stop:node})]),1,1)
    const received=decode(JSON.stringify(packet))
    assert.ok(received?.type==='npc',String(node))
    assert.equal(received.people[0][15]%3,node!%3)
  }
})

test('a full snapshot fits one relay frame and skips riders inside a bus',()=>{
  const cars=Array.from({length:70},(_,i)=>car(4e9+i,1234.567+i,{service:{coach:false,line:busLine(1),door:.5,remaining:0,outOfService:false,shuttle:'Ruta'}}))
  const people=Array.from({length:40},(_,i)=>walker(2e6+i,-987.654-i,{jersey:3,waiting:4.5,stop:12}))
  people[0].ride={phase:'aboard'} as never
  const packet=snapshot(sim(cars),crowd(people),59.1234,7)
  assert.equal(packet.cars.length,64)
  assert.equal(packet.people.length,32)
  assert.ok(!packet.people.some(r=>r[0]===2e6))
  const text=JSON.stringify(packet)
  assert.ok(new TextEncoder().encode(text).length<npcBytes,String(text.length))
  assert.equal(decode(text)?.type,'npc')
})

test('a crowded avenue sends the cars nearest to the host and its followers',()=>{
  const cars=Array.from({length:76},(_,i)=>car(i+1,i*10))
  const sent=snapshot(sim(cars),crowd([]),0,1,[{x:750,z:0}]).cars.map(r=>r[0])
  assert.equal(sent.length,64)
  assert.ok(sent.includes(76)&&!sent.includes(1))
})

test('a follower mirrors the host traffic, keeps buses unboardable and releases on leave',()=>{
  const bus=car(5,10,{service:{coach:false,line:busLine(1),door:1,remaining:0,outOfService:true,shuttle:'Sprinter'}})
  const host=snapshot(sim([car(4,0),bus,car(4,20)]),crowd([walker(9,1,{seated:true,waiting:3})]),12,1)
  const w=world(),traffic=sim(),foot=crowd()
  const mirror=npcSync(w,traffic,foot)
  mirror.receive('7',host,1000)
  assert.equal(traffic.cars.length,0)
  mirror.follow('7')
  mirror.frame(.016,1016)
  assert.deepEqual(traffic.cars.map(c=>c.seed),[4,5,4])
  assert.deepEqual(traffic.cars.map(c=>Math.round(c.x)),[0,10,20])
  const b=traffic.cars[1].service!
  assert.equal(b.shuttle,'Sprinter')
  assert.equal(b.outOfService,true)
  assert.equal(b.atStop,undefined)
  assert.equal(foot.people[0].seated,true)
  assert.ok(Math.abs((w.signals!.time)-12.016)<1e-6)
  mirror.receive('7',{...host,seq:1,cars:[]},1100)
  mirror.frame(.016,1116)
  assert.equal(traffic.cars.length,3,'stale sequence ignored')
  mirror.receive('8',{...host,seq:9,cars:[]},1100)
  mirror.frame(.016,1116)
  assert.equal(traffic.cars.length,3,'only the host is mirrored')
  mirror.forget('7')
  assert.equal(mirror.following,false)
  assert.equal(traffic.cars.length,0)
  assert.equal(foot.people.length,0)
})

test('leaving a host resumes the last displayed cars on local lanes without a blank frame',async()=>{
  const {world:w}=(await import('./surveyWorld.ts')).surveyWorld
  const p={x:69.03,z:-478.04,drive:true,yaw:0}
  const traffic=new Traffic(w),foot=crowd(),sync=npcSync(w,traffic,foot)
  traffic.reset(p)
  sync.receive('7',snapshot(traffic,foot,0,1),1000)
  sync.follow('7')
  sync.frame(.016,1016)
  const shown=traffic.cars.filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<100)
  assert.ok(shown.length)
  sync.forget('7')
  assert.ok(traffic.resume(p,sync.takeReleased()!))
  assert.equal(sync.takeReleased(),undefined)
  for(const c of shown){
    const copy=traffic.cars.find(o=>o.seed===c.seed)
    assert.ok(copy&&copy.x===c.x&&copy.z===c.z&&copy.lane.next.includes(copy.exit))
    assert.ok(traffic.obstacle(c.x,c.z,.1))
  }
  traffic.frame(p,.016)
  assert.ok(traffic.cars.length)
})

test('mirrored vehicles block the player on the rendered deck but leave the street below clear',()=>{
  const w=Object.assign(world(),{cells:new Map(),signals:{time:0,lanes:[]},ground:()=>7,height:()=>2})
  const traffic=new Traffic(w),mirror=npcSync(w,traffic,crowd())
  mirror.receive('1',snapshot(sim([car(1,0,{speed:0})]),crowd(),0,1),0)
  mirror.follow('1')
  mirror.frame(.016,16)
  assert.equal(traffic.obstacle(0,5,.94,undefined,7),true)
  assert.equal(traffic.obstacle(0,5,.94,undefined,2),false)
})

test('mirrored cars glide toward the host and snap after a jump',()=>{
  const traffic=sim(),foot=crowd(),mirror=npcSync(world(),traffic,foot)
  mirror.receive('1',snapshot(sim([car(1,0,{speed:0})]),foot,0,1),0)
  mirror.follow('1')
  mirror.receive('1',snapshot(sim([car(1,2,{speed:0})]),crowd(),0,2),200)
  mirror.frame(.016,200)
  const x=traffic.cars[0].x
  assert.ok(x>0&&x<2,String(x))
  mirror.receive('1',snapshot(sim([car(1,50,{speed:0})]),crowd(),0,3),400)
  mirror.frame(.016,400)
  assert.ok(traffic.cars[0].x>40)
})

test('a follower keeps the alternate white Ruta on route 93',()=>{
  const vehicle=periodVehicle('93',true)
  const bus=car(68222289924,10,{service:{coach:false,line:busLine(-93),vehicle,shuttle:'Ruta',door:1,remaining:0,outOfService:false}})
  const packet=snapshot(sim([bus]),crowd(),2,1)
  assert.equal(decode(JSON.stringify(packet))?.type,'npc')
  const t=sim(),mirror=npcSync(world(),t,crowd())
  mirror.receive('7',packet,1000)
  mirror.follow('7')
  mirror.frame(.016,1016)
  assert.equal(t.cars[0].service?.vehicle?.name,'Ruta 20')
  assert.equal(t.cars[0].service?.vehicle,vehicle)
})

test('followers preserve trolley equipment and the direction of a scheduled run',()=>{
  const trolley=car(12,20,{service:{coach:true,trolley:true,line:busLine(-1031),door:0,remaining:0,outOfService:false}})
  const traffic=sim(),mirror=npcSync(world(),traffic,crowd())
  mirror.receive('7',snapshot(sim([trolley]),crowd(),12,1),1000)
  mirror.follow('7')
  mirror.frame(.016,1016)
  assert.equal(traffic.cars[0].service?.trolley,true)
  assert.equal(traffic.cars[0].service?.line.to,'пл. Запорізька')
})

test('a chase keeps its own traffic while another player leads',()=>{
  const traffic=sim(),mirror=npcSync(world(),traffic,crowd())
  mirror.receive('7',snapshot(sim([car(1,20)]),crowd(),12,1),1000)
  mirror.follow('7');mirror.frame(.016,1016)
  assert.equal(traffic.cars.length,1)
  mirror.alone(true)
  assert.ok(!mirror.following&&!traffic.cars.length)
  mirror.follow('7');assert.ok(!mirror.following,'the leader took over again')
  mirror.alone(false);mirror.follow('7');assert.ok(mirror.following)
})

test('people with tasks stand in their places whatever the leader sends',()=>{
  const foot=crowd(),mirror=npcSync(world(),sim(),foot),[sent]=givers
  mirror.receive('7',snapshot(sim(),crowd([walker(9,1),walker(sent.seed,sent.p[0])]),12,1),1000)
  mirror.follow('7');mirror.frame(.016,1016)
  for(const g of givers)assert.equal(foot.people.filter(w=>w.seed===g.seed).length,1,g.who)
  assert.equal(foot.people.length,givers.length+1)
  mirror.frame(.016,1032);assert.equal(foot.people.length,givers.length+1)
})

test('a delayed snapshot and its catch-up burst neither freeze nor launch moving traffic',()=>{
  const traffic=sim(),mirror=npcSync(world(),traffic,crowd())
  const arrivals=[0,200,400,800,840,1000,1200]
  const xs:number[]=[]
  for(let ms=0;ms<=2600;ms+=10){
    const i=arrivals.indexOf(ms)
    if(i>=0){
      mirror.receive('1',snapshot(sim([car(1,i*2,{speed:10,braking:false})]),crowd(),i*.2,i+1),ms)
      mirror.follow('1')
    }
    mirror.frame(.01,ms)
    xs.push(traffic.cars[0].x)
  }
  assert.ok(xs[79]-xs[69]>.5,'keeps rolling during a delayed update')
  assert.ok(xs[100]<=10,'a 40 ms burst must not turn 10 m/s into 50 m/s')
  assert.ok(xs[260]<=20.1,'prediction stops after a bounded coast')
  mirror.receive('1',snapshot(sim([car(1,20,{speed:0})]),crowd(),2,8),2600)
  mirror.frame(.5,3100)
  assert.ok(Math.abs(traffic.cars[0].x-20)<.01)
})

// Shown speed of one car at 10 m/s, frame by frame, in m/s along its road.
function playback(arrivals:number[],where:(ms:number)=>number,until:number,tick=10){
  const traffic=sim(),mirror=npcSync(world(),traffic,crowd()),speeds:number[]=[]
  let seq=0,x:number|undefined
  for(let ms=0;ms<=until;ms+=tick){
    while(arrivals.length&&arrivals[0]<=ms){
      mirror.receive('1',snapshot(sim([car(1,where(arrivals.shift()!),{speed:10,braking:false})]),crowd(),ms/1000,++seq),ms)
      mirror.follow('1')
    }
    mirror.frame(Math.min(.1,tick/1000),ms)
    const at=traffic.cars[0].x
    if(x!==undefined)speeds.push((at-x)/tick*1000)
    x=at
  }
  return {speeds,x:x!}
}
const every=(from:number,to:number)=>Array.from({length:(to-from)/200+1},(_,i)=>from+i*200)

test('traffic neither stops nor leaps when snapshots pause for a second',()=>{
  const {speeds,x}=playback([...every(0,1000),...every(2000,5000)],ms=>ms/100,5000)
  const seen=speeds.slice(30)
  assert.ok(Math.min(...seen)>1,'slowest '+Math.min(...seen))
  assert.ok(Math.max(...seen)<19,'fastest '+Math.max(...seen))
  assert.ok(Math.abs(x-50)<1.5,'caught up: '+x)
})

test('traffic does not roll backwards after its host froze for a second',()=>{
  // The host stood still for a second, and its physics made up only 100 ms of it.
  const {speeds,x}=playback([...every(0,1000),...every(2000,5000)],ms=>(ms<2000?ms:ms-900)/100,5000)
  const seen=speeds.slice(30)
  assert.ok(Math.min(...seen)>1,'slowest '+Math.min(...seen))
  assert.ok(Math.max(...seen)<19,'fastest '+Math.max(...seen))
  assert.ok(Math.abs(x-41)<1.5,'back in step: '+x)
})

test('a viewer at five pictures a second still keeps up with the street',()=>{
  const {speeds,x}=playback(every(0,4000),ms=>ms/100,4000,200)
  assert.ok(Math.max(...speeds)<19,'fastest '+Math.max(...speeds))
  assert.ok(Math.abs(x-40)<1.5,String(x))
})

test('a turning car coasts along its bend, a braking one stops early',()=>{
  const traffic=sim(),mirror=npcSync(world(),traffic,crowd())
  for(const [seq,x] of [[1,-2],[2,0]]){
    mirror.receive('1',snapshot(sim([car(1,x,{speed:10,braking:false,curvature:.1}),car(2,x,{speed:10,z:50})]),crowd(),0,seq),seq*200)
    mirror.follow('1')
  }
  for(let ms=400;ms<=2400;ms+=10)mirror.frame(.01,ms)
  const [turning,braking]=traffic.cars
  assert.ok(turning.z>6.5&&turning.v>.5,'follows the bend: '+turning.z)
  assert.ok(braking.x<3.1,'does not run the line: '+braking.x)
})

test('a repeated position overrides stale speed until that vehicle moves again',()=>{
  const traffic=sim(),mirror=npcSync(world(),traffic,crowd())
  const rows=Array.from({length:6},(_,i)=>car(i+1,10*i))
  const send=(seq:number,ms:number)=>{
    const packet=snapshot(sim(rows),crowd(),12,seq)
    // Exercise every vehicle kind in the wire layout, including both bus sizes.
    packet.cars.forEach((row,i)=>{row[7]=i;row[8]=i===5?-1031:1})
    mirror.receive('host',packet,ms)
    mirror.follow('host')
  }
  for(let ms=0;ms<1200;ms+=10){
    if(ms%200===0)send(1+ms/200,ms)
    mirror.frame(.01,ms)
    for(const [i,c] of traffic.cars.entries()){
      assert.equal(c.x,10*i,'no forward drift or backward correction')
      assert.equal(c.metres,0,'stationary wheels')
    }
  }
  rows[1].z+=1.6;rows[1].u=0;rows[1].v=1
  send(7,1200)
  mirror.frame(.1,1350)
  assert.ok(traffic.cars[1].z>rows[1].z,'movement on either axis restores prediction')
  assert.equal(traffic.cars[0].x,0,'the other lane stays still')
})

test('a vehicle the follower took stays out of the mirror while the host goes on sending it',()=>{
  const traffic=sim(),sync=npcSync(world(),traffic,crowd())
  const send=(seq:number)=>sync.receive('host',snapshot(sim([car(1,seq),car(2,30+seq)]),crowd(),seq,seq),seq*200)
  sync.follow('host')
  send(1);sync.frame(.1,300)
  sync.drop(traffic.cars[0])
  for(const seq of [2,3]){
    send(seq);sync.frame(.1,seq*200+100)
    assert.deepEqual(traffic.cars.map(c=>c.seed),[2])
  }
})

test('followers see who sits down, holds a phone or an umbrella',()=>{
  const people=[walker(1,1,{seated:true,settling:1,waiting:40,blend:0}),walker(2,3,{doing:'phone',raise:1,blend:0}),
    walker(3,5,{doing:'photo',raise:1,blend:0}),walker(4,7,{cover:1})]
  const packet=decode(JSON.stringify(snapshot(sim(),crowd(people),1,1)))
  assert.ok(packet?.type==='npc')
  const foot=crowd(),sync=npcSync(world(),sim(),foot)
  sync.receive('host',packet,0);sync.follow('host')
  for(let i=1;i<=60;i++)sync.frame(1/60,i*16)
  const [sitting,phone,photo,wet]=foot.people
  assert.ok(sitting.seated&&sitting.settling!>0&&sitting.settling!<1)
  assert.equal(phone.doing,'phone');assert.ok(phone.raise!>.9)
  assert.equal(photo.doing,'photo');assert.equal(wet.cover,1);assert.ok(!wet.doing)
})

test('joining and changing hosts preserve the visible approach until it leaves the camera',async()=>{
  const {world:w}=(await import('./surveyWorld.ts')).surveyWorld
  const {PerspectiveCamera}=await import('three')
  const p={x:69.03,z:-478.04,yaw:0,drive:true}
  const camera=new PerspectiveCamera(65,1.5,.1,500)
  camera.position.set(p.x,w.height(p.x,p.z)+2,p.z)
  const look=(sign:number)=>{
    camera.lookAt(p.x+sign*30,camera.position.y,p.z+sign*30)
    camera.updateMatrixWorld()
  }
  look(-1)
  const traffic=new Traffic(w),foot=crowd(),sync=npcSync(w,traffic,foot)
  traffic.reset(p)
  const [local,match,fresh]=traffic.cars.filter(c=>!c.service&&c.x<p.x&&c.z<p.z&&Math.hypot(p.x-c.x,p.z-c.z)<140)
  const behind=traffic.cars.find(c=>!c.service&&c.x>p.x+15&&c.z>p.z+15)!
  traffic.cars=[local,match]
  const packet=snapshot(sim([{...match,x:match.x+2},fresh,behind]),foot,0,1)
  const metres=local.metres
  sync.receive('7',packet,0);sync.follow('7',p,camera);sync.frame(.016,16)
  assert.ok(traffic.cars.includes(local)&&local.metres>metres)
  const blended=traffic.cars.find(c=>c.seed===match.seed)!
  assert.equal(blended.x,match.x)
  assert.ok(traffic.cars.some(c=>c.seed===behind.seed))
  assert.ok(traffic.obstacle(local.x,local.z,.1))
  assert.ok(!traffic.cars.some(c=>c.seed===fresh.seed))
  assert.ok(!traffic.obstacle(fresh.x,fresh.z,.1))
  sync.receive('7',{...packet,seq:2},200);sync.frame(.016,216)
  assert.ok(blended.x>match.x&&blended.x<match.x+2)
  assert.ok(!traffic.cars.some(c=>c.seed===fresh.seed))
  sync.receive('7',{...packet,seq:3,cars:packet.cars.filter(r=>r[0]!==fresh.seed)},217)
  sync.receive('7',{...packet,seq:4},218);sync.frame(.001,219)
  assert.ok(!traffic.cars.some(c=>c.seed===fresh.seed))
  // The next host has neither of the visible cars. One needs a lane
  // recovered from its mirrored pose, the other is still driving locally.
  sync.receive('2',snapshot(sim([fresh,behind]),foot,0,1),220)
  sync.follow('2',p,camera);sync.frame(.016,236)
  assert.ok(traffic.cars.some(c=>c.seed===match.seed&&c.lane))
  const retained=traffic.cars.find(c=>c.seed===local.seed)!
  assert.ok(retained)
  sync.drop(retained);sync.frame(.016,252)
  assert.ok(!traffic.cars.some(c=>c.seed===local.seed))
  look(1);sync.frame(.016,268)
  assert.deepEqual(traffic.cars.map(c=>c.seed),[fresh.seed,behind.seed])
  assert.ok(traffic.obstacle(fresh.x,fresh.z,.1))
  assert.ok(!traffic.obstacle(local.x,local.z,.1))
})

test('the line 38 diesel bus mirrors as a coach with its full three-door footprint',()=>{
  const service={coach:true,line:busLine(-38),door:1,remaining:0,outOfService:false,passenger:true}
  const packet=snapshot(sim([car(64,0,{service})]),crowd(),12,1)
  const received=decode(JSON.stringify(packet))
  assert.ok(received?.type==='npc')
  const traffic=sim(),mirror=npcSync(world(),traffic,crowd())
  mirror.receive('7',received,1000)
  mirror.follow('7')
  mirror.frame(.016,1016)
  const s=traffic.cars[0].service!
  assert.ok(cityBus(s))
  assert.equal(s.line.ref,'38')
  assert.ok(!s.trolley&&!s.trolleybus&&!s.passenger)
  assert.equal(s.atStop,undefined)
  assert.equal(bulkOf(s).discs.length,9)
  assert.ok(!cityBus({...s,line:busLine(12432678)}),'preserve anonymous trips')
})

test('a white Sprinter shares its scheduled line and keeps its trim on the follower',()=>{
  const cars=[-80,-89].flatMap(line=>[false,true].map(alt=>{
    const vehicle=periodVehicle(String(-line),alt)!
    const coach=vehicle.body==='Bogdan'
    return car(-line*2+Number(alt),0,{service:{coach,vehicle,shuttle:coach?undefined:'Sprinter',
      line:busLine(line),remaining:0,door:0,outOfService:false}})
  }))
  const packet=snapshot(sim(cars),crowd(),12,1)
  const traffic=sim(),mirror=npcSync(world(),traffic,crowd())
  mirror.receive('7',packet,1000)
  mirror.follow('7')
  mirror.frame(.016,1016)
  assert.deepEqual(traffic.cars.map(c=>c.service?.vehicle?.name),['LT35','W903','Bogdan A091','W903'])
})

test('two-wheel traffic stays recognisable after the relay truncates a late seed',()=>{
  const seed=11327013
  const host=snapshot(sim([car(seed+2**32,2,{bike:true}),car(seed,22,{service:{coach:false,line:busLine(1),door:0,remaining:0,outOfService:false,shuttle:'Sprinter'}})]),crowd([]),1,1)
  const traffic=sim(),mirror=npcSync(world(),traffic,crowd())
  mirror.receive('7',host,1000)
  mirror.follow('7')
  mirror.frame(.016,1016)
  assert.deepEqual(traffic.cars.map(c=>c.bike),[true,false])
})

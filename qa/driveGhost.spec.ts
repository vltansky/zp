import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/motion.ts'
import {Traffic} from '../src/traffic.ts'
import {decode} from '../src/cityWire.ts'
import {surveyWorld} from './surveyWorld.ts'

const {world,city}=surveyWorld
test('the spawn grace clock waits for movement, including after a map jump',()=>{
  const p=new Player(world)
  p.drive=true
  for(const start of [0,100000]){
    p.speed=0
    p.protection.spawn()
    p.updateGhost(start+80000,true)
    assert.ok(p.ghost)
    p.speed=-2
    p.updateGhost(start+81000,true)
    p.updateGhost(start+82999,false)
    assert.ok(p.ghost)
    p.trafficAt=(_x,z)=>z>1
    p.updateGhost(start+83000,false)
    assert.ok(p.ghost,'rear bumper still overlaps')
    p.trafficAt=()=>false
    p.updateGhost(start+83001,false)
    assert.ok(!p.ghost)
  }
})
test('idle requires a minute stopped without driving controls and cannot start while coasting',()=>{
  const p=new Player(world)
  p.drive=true
  p.side=1
  p.updateGhost(90000,false)
  p.side=0
  p.updateGhost(140000,true)
  p.updateGhost(199999,false)
  assert.ok(!p.ghost)
  p.updateGhost(200000,false)
  assert.ok(p.ghost)
  p.speed=1
  p.updateGhost(200010,true)
  p.updateGhost(202010,false)
  assert.ok(!p.ghost)
  p.drive=false
  p.updateGhost(300000,false)
  assert.ok(!p.ghost)
})
function approachDriver(ghost:boolean){
  const p=new Player(world),traffic=new Traffic(world)
  p.place(city.places[0])
  traffic.reset(p)
  const car=traffic.cars.find(c=>c.lane.len-c.at>32)!
  traffic.cars=[car]
  p.x=car.x+car.u*21;p.z=car.z+car.v*21
  p.drive=true
  if(ghost)p.protection.spawn()
  let nearest=Infinity
  for(let i=0;i<150;i++){
    traffic.frame(p,.04)
    nearest=Math.min(nearest,Math.hypot(car.x-p.x,car.z-p.z))
  }
  return {nearest,distance:Math.hypot(car.x-p.x,car.z-p.z),speed:car.speed}
}
test('a bot can pass through the spawning car',()=>{
  const {nearest,distance}=approachDriver(true)
  assert.ok(nearest<1)
  assert.ok(distance>3)
})
test('a bot still queues behind an active driver stopped in its lane',()=>{
  const {nearest,speed}=approachDriver(false)
  assert.ok(nearest>3&&nearest<10)
  assert.ok(speed<.1)
})
test('only a literal true on a car pose enables ghosting',()=>{
  const pose={type:'pose',seq:1,x:0,y:0,z:0,yaw:0,jump:false,model:0}
  const read=(ghost:unknown,model=0)=>decode(JSON.stringify({...pose,model,ghost}))
  assert.deepEqual(read(true),{...pose,ghost:true})
  assert.deepEqual(read('true'),pose)
  assert.deepEqual(read(true,-1),{...pose,model:-1})
})

test('the relay checks both ends of a car and ignores pedestrians and other road levels',async()=>{
  const {overlappingCars}=await import('../src/driveGhost.ts')
  const a={x:0,z:0,y:10,yaw:0},b={...a,z:4,model:0}
  assert.ok(overlappingCars(a,b))
  assert.ok(!overlappingCars(a,{...b,y:15}))
  assert.ok(!overlappingCars(a,{...b,model:-1}))
  assert.ok(!overlappingCars(a,{...b,yaw:Math.PI/2}))
})

test('the city keeps a returning driver ghosted until the other car clears',async()=>{
  const {City}=await import('../relay/city.js')
  const room=new City({},{}),driver={},other={}
  for(const socket of [driver,other])room.peers.set(socket,{seq:0,frames:[],moves:[]})
  const send=(socket:object,seq:number,x:number,ghost=false)=>{
    room.receive(socket,JSON.stringify({type:'pose',seq,x,y:0,z:0,yaw:0,model:0,jump:seq===1,ghost}))
    return JSON.parse(room.peers.get(socket).raw).ghost
  }
  send(other,1,0)
  assert.equal(send(driver,1,0,true),true)
  assert.equal(send(driver,2,1),true)
  assert.equal(send(driver,3,3),undefined)
})

test('a suspended tab can keep its connection without blocking the avenue',async()=>{
  const {staleCar}=await import('../src/driveGhost.ts')
  assert.equal(staleCar(65000,5001),false)
  assert.equal(staleCar(65000,5000),true)
  const p=new Player(world)
  p.drive=true
  p.updateGhost(5000,false)
  p.updateGhost(65000,true)
  assert.ok(p.ghost,'first input after a suspended frame must not bypass protection')
})

test('a tab suspended at speed resumes with grace and waits for clearance',()=>{
  const p=new Player(world)
  p.drive=true
  p.speed=8
  p.updateGhost(100,false)
  p.updateGhost(60100,false)
  p.updateGhost(62099,false)
  assert.ok(p.ghost)
  p.peerOverlap=()=>true
  p.updateGhost(62100,false)
  assert.ok(p.ghost)
  p.peerOverlap=()=>false
  p.updateGhost(62101,false)
  assert.ok(!p.ghost)
})

test('late arrivals see suspended cars as ghosts immediately',async()=>{
  const {City}=await import('../relay/city.js')
  const room=new City({},{}),car={model:0},walker={model:-1}
  for(const pose of [car,walker])room.peers.set({},{pose,sample:100})
  assert.deepEqual(room.roster(60099).map(p=>p.pose),[car,walker])
  assert.deepEqual(room.roster(60100).map(p=>p.pose),[{model:0,ghost:true},walker])
  assert.deepEqual(car,{model:0})
})

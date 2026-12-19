import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FootTraffic,type Person} from '../src/footTraffic.ts'
import type {World} from '../src/geography.ts'
import {strides} from '../src/stride.ts'

function scenario(blocked=(x:number,z:number,r:number)=>false){
  const world={ground:()=>0,height:()=>0,wall:()=>false,wet:()=>false,near:()=>({edges:[]})} as unknown as World
  const flow=Object.assign(Object.create(FootTraffic.prototype),{world,blocked,seconds:0,last:[0,0],cars:()=>[],people:[],guests:[]}) as FootTraffic
  const actor=(z:number)=>{
    const edge={a:[0,-8],b:[0,8],len:16,r:{w:3,type:'footway'}}
    const w={edge,sign:1,at:z+8,seed:flow.people.length+1,x:0,z,y:0,heading:0,cruise:1.36,phase:0,rest:0,
      speed:0,scale:1,blend:0,pause:0,metres:0,stride:strides[1]} as Person
    flow.people.push(w)
    return w
  }
  const car={x:-2.28,z:0,drive:true,yaw:Math.PI/2,speed:12,side:0}
  const hit=()=>flow.vehicleContact(car,car.x+1.17,car.z,.93,0)
  return {flow,actor,car,hit}
}

test('each swept contact is latched per walker and ignores passengers and other levels',()=>{
  const {flow,actor,hit,car}=scenario()
  const a=actor(.49),b=actor(-.49),seated=actor(0),lower=actor(0),rider=actor(0)
  seated.seated=true;lower.y=-2.6;rider.ride={phase:'aboard'} as Person['ride']
  assert.equal(flow.obstacle(0,0,.31,0),true)
  car.drive=false
  assert.equal(hit(),false)
  car.drive=true
  assert.equal(hit(),true)
  assert.ok(a.reaction&&b.reaction)
  const first=a.reaction
  for(let i=0;i<15;i++)assert.equal(hit(),true)
  assert.equal(a.reaction,first)
  assert.ok(!lower.reaction&&!seated.reaction&&!rider.reaction)
  flow.people=[seated,lower,rider]
  assert.equal(hit(),false)
})

test('momentum follows forward and reverse motion, and a glancing brush transfers less',()=>{
  function trial(speed:number,offset=0){
    const {flow,actor,car}=scenario()
    const w=actor(offset)
    car.speed=speed
    const sign=Math.sign(speed)
    car.x=-sign*(1.17+Math.sqrt(1.21**2-offset**2))
    assert.ok(flow.vehicleContact(car,car.x+sign*1.17,0,.93,0))
    car.x=6
    for(let i=0;i<30;i++)flow.frame(car,1/60)
    return {x:w.x,d:Math.hypot(w.x,w.z-offset)}
  }
  const hard=trial(14),slow=trial(.8),brush=trial(14,1.19),reverse=trial(-9)
  assert.ok(hard.d>1.3&&hard.x>.55)
  assert.ok(slow.d>.05&&slow.d<.45)
  assert.ok(brush.d<hard.d*.6)
  assert.ok(reverse.x<-.5)
})

test('stumble and recovery travel continuously at 30, 60, 90 and 120 Hz',()=>{
  const peaks=[]
  for(const fps of [30,60,90,120]){
    const {flow,actor,car,hit}=scenario()
    const w=actor(0)
    hit()
    let farthest=0
    for(let i=0;i<fps*6&&w.reaction;i++){
      const {x,z}=w
      car.x=Math.min(6,car.x+car.speed/fps)
      flow.frame(car,1/fps)
      farthest=Math.max(farthest,Math.hypot(w.x,w.z))
      assert.ok(Math.hypot(w.x-x,w.z-z)<8/fps)
    }
    peaks.push(farthest)
    assert.ok(farthest>1.2)
    assert.equal(w.reaction,undefined)
    assert.ok(Math.hypot(w.x,w.z)<.001)
  }
  assert.ok(Math.max(...peaks)-Math.min(...peaks)<.03)
})

test('a blocked landing stops short of scenery and a stationary overlap never restarts the stumble',()=>{
  const {flow,actor,car,hit}=scenario((x,z,r)=>x+r>.67)
  const w=actor(0)
  hit()
  const original=w.reaction
  for(let i=0;i<180;i++){
    flow.frame(car,1/60);hit()
    assert.ok(w.x<=.36)
    assert.equal(w.reaction,original)
  }
  car.x=-6
  for(let i=0;i<300&&w.reaction;i++)flow.frame(car,1/60)
  assert.equal(w.reaction,undefined)
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FootTraffic,type Person} from '../src/footTraffic.ts'
import type {World} from '../src/geography.ts'
import {strides} from '../src/stride.ts'

function scenario(blocked=(x:number,z:number,r:number)=>false){
  const world={ground:()=>0,height:()=>0,wall:()=>false,wet:()=>false,near:()=>({edges:[]}),cells:new Map()} as unknown as World
  const flow=Object.assign(Object.create(FootTraffic.prototype),{world,blocked,seconds:0,last:[0,0],cars:()=>[],people:[],guests:[],crossers:[],others:[],spots:[],zebras:{plan(){},at(){}}}) as FootTraffic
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

test('a horn draws a glance without changing the walk, pauses cleanly and cannot be spammed',()=>{
  for(const fps of [30,60,120]){
    const {flow,car,actor}=scenario(),control=scenario()
    const w=actor(0),other=control.actor(0)
    // Beside the bonnet, not in front of it.
    car.speed=0;car.x=-7;car.z=-2
    flow.horn(car)
    const first=w.notice
    assert.ok(first)
    flow.frame(car,0)
    assert.equal(w.lead,undefined)
    for(let n=0;n<fps*3;n++){
      flow.frame(car,1/fps);control.flow.frame(car,1/fps)
      assert.deepEqual([w.x,w.z,w.heading,w.phase,w.metres],[other.x,other.z,other.heading,other.phase,other.metres])
      if(n===Math.floor(fps*.4)){
        assert.ok(w.lead!<-.5&&w.lead!>=-.78)
        flow.horn(car)
        assert.equal(w.notice,first)
      }
    }
    assert.equal(w.notice,undefined)
    assert.ok(Math.abs(w.lead!)<.01)
    flow.horn(car)
    assert.ok(w.notice&&w.notice!==first)
  }
})

test('only an approaching close pass at street level draws the walker’s attention',()=>{
  for(const [x,z,speed,expected] of [[-5,2,10,true],[5,2,-10,true],[5,2,10,false],[-5,4,10,false],[-2,2,2,false]] as const){
    const {flow,car,actor}=scenario()
    const w=actor(z)
    Object.assign(car,{x,speed})
    flow.frame(car,.04)
    assert.equal(!!w.notice,expected)
    assert.equal(w.reaction,undefined)
  }
  const {flow,car,actor}=scenario()
  const far=actor(0),rider=actor(0),below=actor(0),stairs=actor(0),bench=actor(0)
  far.x=24;rider.ride={phase:'climb'} as Person['ride'];below.y=-3
  stairs.edge.crossing={} as Person['edge']['crossing']
  bench.seated=true;bench.waiting=8;bench.edge.access=bench
  flow.horn({...car,y:0})
  assert.ok(!far.notice&&!rider.notice&&!below.notice&&!stairs.notice&&bench.notice)
})

// Use the walking loop and all three bumper samples so a successful dodge
// cannot be an unobserved stumble or a one-frame teleport through the car.
function parallelPass({fps=60,right=1,gear=1,brake=0,width=2.8,level=0,wall=false,crowd=false,away=false}={}){
  const {flow,actor,car}=scenario(x=>wall&&Math.abs(x)>.01)
  const w=actor(0)
  w.speed=w.cruise;w.blend=1;w.waited=true;w.edge.r.w=width
  const other=crowd?actor(.78):undefined
  if(other){other.x=right;other.pause=6}
  Object.assign(car,{x:-right,z:away?4:-10,yaw:gear===1?Math.PI:0,speed:10*gear,y:level})
  let peak=0,hit=false
  for(let i=0;i<fps*3.2;i++){
    car.speed=gear*Math.max(0,10-brake*i/fps)
    car.z=Math.min(14,car.z+Math.abs(car.speed)/fps)
    for(const d of [0,1.17,-1.17]){
      if(flow.vehicleContact(car,car.x,car.z+d,.93,level))hit=true
    }
    const {x,z,metres}=w
    flow.frame(car,1/fps)
    if(hit)break
    peak=Math.max(peak,Math.abs(w.x))
    assert.ok(Math.abs(w.x)<=width/2-.31+1e-6)
    assert.ok(Math.abs(Math.hypot(x-w.x,z-w.z)-(w.metres-metres))<1e-7)
    if(other)assert.ok(Math.hypot(w.x-other.x,w.z-other.z)>=.83)
    assert.equal(w.sign,1)
  }
  return {hit,peak,w}
}

test('near misses step away on the same path, match gait travel and recenter',()=>{
  for(const fps of [30,60,120])for(const right of [1,-1])for(const gear of [1,-1]){
    const {hit,peak,w}=parallelPass({fps,right,gear})
    assert.equal(hit,false)
    assert.ok(peak>.65&&peak<=.8)
    assert.ok(Math.abs(w.x)<.01)
    assert.ok(w.z>2)
  }
})
test('stopping short, driving away or passing above the walker needs no step',()=>{
  for(const args of [{brake:8},{level:4},{away:true},{right:2.8}]){
    const {hit,peak}=parallelPass(args)
    assert.equal(hit,false)
    assert.equal(peak,0)
  }
})
test('a wall beside the path cannot be dodged through',()=>{
  const {hit,peak}=parallelPass({wall:true})
  assert.equal(hit,true)
  assert.equal(peak,0)
})
// Drive at somebody across their path, with the same bumper samples as the game.
function driveAt(w:Person,flow:FootTraffic,car:ReturnType<typeof scenario>['car'],{fps=60,speed=11,z=0,narrow=false}={}){
  if(narrow)w.edge.r.w=.7
  // Nobody new arrives while the car travels.
  Object.assign(flow,{populate(){}})
  Object.assign(car,{x:-16,z:w.z+z,speed})
  const home=[w.x,w.z]
  let hit=false,jumped=false
  for(let i=0;i<fps*7;i++){
    if(car.x<30)car.x+=speed/fps
    else car.drive=false
    for(const d of [0,1.17,-1.17])if(car.drive&&flow.vehicleContact(car,car.x+d,car.z,.93,(car as {y?:number}).y??0))hit=true
    flow.frame(car,1/fps)
    if(w.reaction)jumped=true
  }
  return {hit,jumped,home}
}
test('people jump clear of a car that would run them over, and come back',()=>{
  for(const fps of [30,60,120])for(const z of [.6,-.6,.05])for(const speed of [7,11,17])for(const narrow of [false,true]){
    const {flow,car,actor}=scenario()
    const w=actor(0)
    w.seed=8;w.pause=9
    const {hit,jumped,home}=driveAt(w,flow,car,{fps,speed,z,narrow})
    assert.ok(jumped,'nobody moved')
    assert.equal(hit,false,`run over at ${speed} m/s, ${fps} fps, ${z}`)
    assert.equal(w.reaction,undefined)
    assert.ok(Math.hypot(w.x-home[0],w.z-home[1])<6)
  }
})
test('nobody jumps from a car that passes by, brakes in time or cannot reach them',()=>{
  for(const [z,y] of [[2.2,0],[0,5]] as const){
    const {flow,car,actor}=scenario()
    const w=actor(0)
    w.pause=9
    Object.assign(car,{y})
    const {jumped}=driveAt(w,flow,car,{z:-z})
    assert.equal(jumped,false)
  }
})
test('a horn clears the way in front of a standing car and nowhere else',()=>{
  const {flow,car,actor}=scenario()
  const front=actor(0),beside=actor(3),behind=actor(.4),seated=actor(-1.1)
  behind.x=-12;seated.seated=true;seated.waiting=20
  Object.assign(car,{x:-5,speed:0})
  flow.horn(car)
  assert.ok(front.reaction)
  assert.ok(!beside.reaction&&!behind.reaction&&!seated.reaction)
  for(let i=0;i<40;i++)flow.frame(car,1/60)
  assert.ok(Math.abs(front.z)>1.25,'still in front of the bonnet')
})
test('some people look up at somebody who walks towards them, once',()=>{
  const {flow,actor}=scenario()
  const shy=actor(-3),open=actor(-3)
  shy.seed=8;open.seed=5;shy.x=1.5
  const player={x:0,z:1,yaw:0,drive:false}
  let looks=0
  for(let i=0;i<60;i++){flow.frame(player,1/60);if(open.notice&&shy.notice===undefined)looks++}
  assert.ok(looks>20)
})
test('a bystander retains their space when the escape side is occupied',()=>{
  const {peak}=parallelPass({crowd:true})
  assert.ok(peak>.1&&peak<.35)
})
test('a hard impact knocks a pedestrian down onto the ground and overrides an unfinished dodge',async()=>{
  const {fallPose}=await import('../src/stumble.ts')
  const {flow,actor,car}=scenario()
  const fast=actor(0),gentle=actor(0)
  car.speed=.8
  assert.equal(flow.vehicleContact(car,car.x+1.17,0,.93,0),true)
  assert.ok(gentle.reaction?.hit&&!gentle.reaction.fall)
  assert.deepEqual(fallPose(gentle.reaction),{tilt:0,lift:0})

  flow.people=[fast]
  fast.reaction={x:0,z:0,dx:0,dz:1,strength:.5,age:.2,duration:.95,turn:0,blocked:false,startBlend:0}
  fast.z=.3
  car.speed=12
  assert.equal(flow.vehicleContact(car,car.x+1.17,0,.93,0),true)
  assert.ok(fast.reaction?.hit&&fast.reaction.fall)
  assert.equal(fast.reaction.x,0)
  assert.equal(fast.reaction.z,0)
  const hit=fast.reaction
  hit.age=hit.duration*.15
  assert.ok(fallPose(hit).lift>.15)
  hit.age=hit.duration*.5
  assert.ok(fallPose(hit).tilt>1.4)
  hit.age=hit.duration
  assert.deepEqual(fallPose(hit),{tilt:0,lift:0})
})


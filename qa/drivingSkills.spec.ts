import test from 'node:test'
import assert from 'node:assert/strict'
import {DrivingSkills} from '../src/drivingSkills.ts'
import {KeyboardDrive} from '../src/keyboardDrive.ts'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'
import type {Motorist} from '../src/traffic.ts'

function rig(){
  const p=new Player({ground:()=>0,wall:()=>false,street:()=>({edge:{r:{w:10}},d:0}),
    crossingAt:()=>undefined,wet:()=>false} as unknown as World)
  p.sport=p.drive=true;p.speed=20
  const score=new DrivingSkills(),cars:Motorist[]=[]
  const road={cars,apart:()=>false}
  const frame=(dt=.01)=>score.frame(p,road,dt)
  frame()
  return {p,score,road,frame}
}

function pass(x=2.4,v=1,speed=10){
  return {x,z:-9,u:0,v,speed} as Motorist
}

test('both directions of traffic score only once, after a close moving pass clears',()=>{
  for(const v of [1,-1])for(const hz of [10,30,144]){
    const {score,frame,road}=rig(),car=pass(2.4,v)
    road.cars.push(car)
    for(let i=0;i<2;i++){
      for(car.z=-9;car.z<11;car.z+=(20+v*car.speed)/hz){
        frame(1/hz)
        if(!i&&car.z<4)assert.equal(score.points,0)
      }
      assert.equal(score.points,150)
    }
  }
})

test('reject traffic overlap, wide gaps, stationary vehicles, other decks, jumps and contact',()=>{
  for(const reason of ['overlap','wide','stopped','apart','jump','contact','crossing','knock','missing']){
    const {score,p,road,frame}=rig()
    const car=pass(reason==='overlap'?1.7:reason==='wide'?3.3:2.3)
    road.cars.push(car)
    if(reason==='stopped')car.speed=0
    if(reason==='apart')road.apart=()=>true
    if(reason==='crossing'){car.v=0;car.u=1}
    for(car.z=-9;car.z<=10;car.z++){
      if(car.z===1){
        if(reason==='jump')car.z=8
        if(reason==='contact')p.contacts++
        if(reason==='knock')car.knock={vx:1,vz:0,spin:0,rest:0}
        if(reason==='missing'){road.cars=[];frame();road.cars=[car]}
      }
      frame(1/30)
    }
    assert.equal(score.points,0,reason)
  }
})

test('keyboard drift previews and pays on a clean exit, chains with a pass and saves the best locally',t=>{
  const data=new Map<string,string>()
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>data.get(k),setItem:(k:string,v:string)=>data.set(k,v)}})
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else Reflect.deleteProperty(globalThis,'localStorage')})
  const {score,p,road,frame}=rig(),input=new KeyboardDrive()
  const keys=new Set(['KeyW','KeyD'])
  for(let i=0;i<170;i++){
    if(i===25)keys.add('Space')
    if(i===43)keys.delete('Space')
    if(i===105){keys.delete('KeyD');keys.add('KeyA')}
    if(i===122)keys.delete('KeyA')
    input.frame(p,keys,i*10,.01,(dt,f,s,fast,brake)=>{p.tick(dt,f,s,fast,brake,false)})
    frame()
    if(i===100){assert.ok(score.preview>100);assert.equal(score.points,0)}
  }
  const drift=score.points
  assert.ok(drift>100&&score.multiplier===1)
  const car=pass()
  road.cars.push(car)
  car.u=-Math.sin(p.yaw);car.v=Math.cos(p.yaw)
  for(let z=-9;z<=9;z++){
    car.x=p.x+z*car.u+2.3*car.v;car.z=p.z+z*car.v-2.3*car.u
    frame(1/30)
  }
  assert.equal(score.points,drift+225)
  assert.equal(score.multiplier,1.5)
  for(let i=0;i<420;i++)frame()
  assert.equal(new DrivingSkills().best,score.points)
  assert.ok(score.visible)
  for(let i=0;i<210;i++)frame()
  assert.ok(!score.visible)
})

test('a scrape, car change, teleport or leaving free drive discards the live combo',()=>{
  for(const reset of ['contact','model','pose','exit']){
    const {score,p,road,frame}=rig(),car=pass()
    road.cars.push(car)
    for(;car.z<=10;car.z++)frame(1/30)
    assert.equal(score.points,150)
    if(reset==='contact')p.contacts++
    if(reset==='model')p.model=1
    if(reset==='pose')p.poseVersion++
    if(reset==='exit')score.reset()
    frame()
    assert.equal(score.points,0)
    assert.equal(score.remaining,0)
  }
})

test('a slide interrupted by leaving the pavement never banks its preview',()=>{
  const {score,p,frame}=rig()
  for(let i=0;i<85;i++){
    p.tick(.01,1,1,false,i<18,false)
    frame()
  }
  assert.ok(score.preview>0)
  p.world.street=()=>({edge:undefined,d:Infinity,cell:undefined}) as ReturnType<World['street']>
  p.tick(.01,1,0,false,false,false)
  frame()
  assert.equal(score.preview,0)
  assert.equal(score.points,0)
  assert.equal(score.label,'Дрифт не зараховано')
  for(let i=0;i<120;i++)frame()
  assert.equal(score.visible,false)
})

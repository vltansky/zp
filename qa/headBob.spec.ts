import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import type {World} from '../src/geography.ts'
import {followCamera,gait,headBob} from '../src/followCamera.ts'
import {Player} from '../src/motion.ts'

test('the walking bob stays within a few centimetres and is zero at rest',()=>{
  assert.deepEqual(headBob(.3,0,false),{y:-0,roll:0})
  for(const running of [false,true])for(let i=0;i<=40;i++){
    const {y,roll}=headBob(i/20,1,running)
    assert.ok(y<=0&&y>=(running?-.034:-.019)-1e-9)
    assert.ok(Math.abs(roll)<=(running?.0042:.0026)+1e-9)
  }
})

test('pace comes from travel, eases in, settles after a stop and ignores a teleport',()=>{
  const step=gait(),dt=1/60
  let low=0
  for(let i=0;i<120;i++)low=Math.min(low,step(1.35*dt,dt).y)
  assert.ok(low<-.015,'a full walk reaches the walking lift')
  let after=step(0,dt)
  for(let t=0;t<1.5;t+=dt)after=step(0,dt)
  assert.ok(Math.abs(after.y)<.0005&&Math.abs(after.roll)<.0001,'still after 1.5 s')
  const jump=gait()
  for(let i=0;i<30;i++)assert.equal(jump(40,dt).y,-0)
  const paused=gait()
  for(let i=0;i<60;i++)paused(1.35*dt,dt)
  const held=paused(0,0)
  assert.deepEqual(paused(0,0),held,'a paused frame keeps the pose')
})

test('reference views, the car, rides and reduced motion keep the eye at 1.64 m',()=>{
  const walk=(still:boolean,set:(p:Player)=>void,fixed=false)=>{
    const cam=new PerspectiveCamera(),follow=followCamera(cam,still)
    const p=new Player({ground:()=>0,wall:()=>false} as unknown as World)
    set(p)
    let lowest=Infinity
    for(let i=0;i<90;i++){p.z-=1.35/60;follow(p,fixed,1/60);if(!p.drive)lowest=Math.min(lowest,cam.position.y)}
    return lowest
  }
  assert.ok(walk(false,()=>{})<1.64-.012,'walking bobs')
  assert.equal(walk(true,()=>{}),1.64,'reduced motion')
  assert.equal(walk(false,()=>{},true),1.64,'reference view')
  assert.equal(walk(false,p=>{p.vertical=1}),1.64,'airborne or on a lift')
  assert.equal(walk(false,p=>{p.trip={} as Player['trip']}),1.64,'riding a bus')
})

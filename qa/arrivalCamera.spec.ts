import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {arrivalFraming} from '../src/arrivalFraming.ts'
import {arrivalCamera,descentWeight} from '../src/arrivalCamera.ts'
import {land,openingInput} from '../src/startup.ts'

test('arrival descends once, with a smooth stop and no overshoot',()=>{
  assert.equal(descentWeight(0),1)
  for(let i=1;i<=260;i++)assert.ok(descentWeight(i/100)<descentWeight((i-1)/100))
  assert.equal(descentWeight(3),0)
  assert.ok(descentWeight(2.59)<.0001)
})

test('entry tracks the car until input, normal chase or reduced motion takes over',t=>{
  const events=new EventTarget()
  let reduced=false
  Object.assign(globalThis,{window:events,matchMedia:()=>({matches:reduced})})
  t.after(()=>{Reflect.deleteProperty(globalThis,'window');Reflect.deleteProperty(globalThis,'matchMedia')})
  const camera=new PerspectiveCamera(),p={x:10,y:31,z:6,speed:0}
  const eye=new Vector3(10,34,12)
  function chase(){
    camera.position.copy(eye)
    camera.lookAt(10,32,1)
  }
  for(const end of ['pointerdown','keydown','speed','complete']){
    chase()
    const shot=arrivalCamera(true)
    shot.frame(camera,p,0)
    assert.ok(camera.position.y>110&&camera.position.y<160)
    assert.ok(Math.abs(camera.getWorldDirection(new Vector3()).y+Math.cos(.86))<1e-6)
    if(end==='speed')p.speed=2
    else events.dispatchEvent(new Event(end))
    chase()
    const rotation=camera.quaternion.clone()
    shot.frame(camera,p,end==='complete'?2.6:.1)
    assert.deepEqual(camera.position,eye)
    assert.ok(camera.quaternion.equals(rotation))
    p.speed=0
  }
  let mapActive=true
  const pausedShot=arrivalCamera(true,()=>mapActive)
  events.dispatchEvent(new Event('keydown'))
  chase()
  pausedShot.frame(camera,p,.1)
  assert.ok(camera.position.y>eye.y,'opening the map keeps the descent available after returning')
  mapActive=false
  events.dispatchEvent(new Event('pointerdown'))
  chase()
  pausedShot.frame(camera,p,.1)
  assert.deepEqual(camera.position,eye)
  for(const enabled of [false,true]){
    reduced=enabled
    arrivalCamera(enabled).frame(camera,p,0)
    assert.deepEqual(camera.position,eye)
  }
})

test('only a fresh pointer press after warmup skips the flight and descent',async t=>{
  const events=new EventTarget(),done=Promise.withResolvers<void>()
  let skips=0
  const preview={ready:()=>done.promise,skip:()=>{skips++;done.resolve()}}
  Object.assign(globalThis,{window:Object.assign(events,{zpArrival:preview,setTimeout}),
    document:new EventTarget(),matchMedia:()=>({matches:false})})
  t.after(()=>{
    done.resolve()
    for(const key of ['window','document','matchMedia'])Reflect.deleteProperty(globalThis,key)
  })
  const early=openingInput()
  events.dispatchEvent(new Event('pointerdown'))
  assert.equal(early.skipped,false)
  early.stop()

  const shot=arrivalCamera(true),camera=new PerspectiveCamera()
  const player={x:0,y:0,z:0,speed:0}
  events.dispatchEvent(new Event('pointerdown'))
  const landing=land()
  shot.frame(camera,player,0)
  assert.ok(camera.position.y>80)
  assert.equal(skips,0)

  events.dispatchEvent(new Event('pointerdown'))
  await landing
  camera.position.y=3
  shot.frame(camera,player,.1)
  assert.equal(camera.position.y,3)
  events.dispatchEvent(new Event('pointerdown'))
  assert.equal(skips,1)
})

test('portrait fly-in keeps the upper corners inside the mobile starter district',t=>{
  Object.assign(globalThis,{window:new EventTarget(),matchMedia:()=>({matches:false})})
  t.after(()=>{Reflect.deleteProperty(globalThis,'window');Reflect.deleteProperty(globalThis,'matchMedia')})
  for(const aspect of [.42,.53,.75]){
    const camera=new PerspectiveCamera(62+(1-aspect)*32,aspect,.1,370)
    const shot=arrivalCamera(true,undefined,arrivalFraming.streetTilt)
    camera.position.set(0,3,6)
    camera.lookAt(0,.8,-5)
    shot.frame(camera,{x:0,y:0,z:0,speed:0},0)
    camera.updateMatrixWorld()
    for(const side of [-1,1]){
      const ray=new Vector3(side,1,0).unproject(camera).sub(camera.position).normalize()
      assert.ok(ray.y<0)
      const hit=camera.position.clone().addScaledVector(ray,-camera.position.y/ray.y)
      assert.ok(Math.hypot(hit.x,hit.z)<210)
    }
    shot.stop()
  }
})

test('arrival reports completion, skip and programmatic stop once',t=>{
  const events=new EventTarget()
  let reduced=false
  Object.assign(globalThis,{window:events,matchMedia:()=>({matches:reduced})})
  t.after(()=>{Reflect.deleteProperty(globalThis,'window');Reflect.deleteProperty(globalThis,'matchMedia')})
  const camera=new PerspectiveCamera(),p={x:10,y:31,z:6,speed:0}
  const reasons:string[]=[]
  const complete=arrivalCamera(true,undefined,undefined,r=>reasons.push(r))
  assert.equal(complete.active,true)
  complete.frame(camera,p,2.6)
  assert.equal(complete.active,false)
  complete.stop()
  assert.deepEqual(reasons,['complete'])

  const skipped=arrivalCamera(true,undefined,undefined,r=>reasons.push(r))
  events.dispatchEvent(new Event('pointerdown'))
  assert.equal(skipped.active,false)
  skipped.frame(camera,p,2.6)
  assert.deepEqual(reasons,['complete','skip'])

  const stopped=arrivalCamera(true,undefined,undefined,r=>reasons.push(r))
  stopped.stop()
  assert.deepEqual(reasons,['complete','skip','stop'])

  reduced=true
  const off=arrivalCamera(true,undefined,undefined,r=>reasons.push(r))
  assert.equal(off.active,false)
  assert.deepEqual(reasons,['complete','skip','stop'])
})

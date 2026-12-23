import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {importSource} from './mount.mjs'
import {mapTilt,maxAltitude} from '../src/overlookZoom.ts'
import type {Point} from '../src/types.ts'
import type {OverlookGlide as Glide} from '../src/overlookGlide.ts'

const {mapLens,OverlookGlide}=await importSource(`export * from './src/overlookGlide.ts'`)

const frame=1/60
const open=(heading=.4)=>{
  const glide:Glide=new OverlookGlide([-3000,-3000,3000,3000])
  glide.reset(100,-50,heading)
  return glide
}
const settle=(glide:Glide)=>{for(let i=0;i<120;i++)glide.step(frame,false)}
// The same pose src/overlook.ts gives the camera over flat ground.
function under({now}:Glide,px:number,py:number):Point{
  const tilt=mapTilt(now.tilt,now.altitude),back=Math.tan(tilt)*now.altitude
  const camera=new PerspectiveCamera(mapLens,1.6,1,5000)
  camera.position.set(now.x-Math.sin(now.heading)*back,now.altitude,now.z+Math.cos(now.heading)*back)
  camera.up.set(Math.sin(now.heading),0,-Math.cos(now.heading))
  camera.lookAt(now.x,0,now.z)
  camera.updateMatrixWorld()
  const ray=new Vector3(px*2/1.6,-py*2,.5).unproject(camera).sub(camera.position)
  const t=-camera.position.y/ray.y
  return [camera.position.x+ray.x*t,camera.position.z+ray.z*t]
}

test('a drag keeps the ground under the pointer at once',()=>{
  for(const heading of [0,.4,2.6]){
    const glide=open(heading),grabbed=under(glide,0,0)
    glide.drag(.01,.01,frame)
    const now=under(glide,.01,.01)
    assert.ok(Math.hypot(now[0]-grabbed[0],now[1]-grabbed[1])<.1,`${heading}: ${grabbed} became ${now}`)
  }
})

test('a wheel notch eases in and stops exactly on its goal',()=>{
  const glide=open()
  glide.zoom(.5,undefined,false)
  assert.equal(glide.now.altitude,215)
  glide.step(frame,false)
  const first=glide.now.altitude
  assert.ok(first>215&&first<215*Math.exp(.5))
  settle(glide)
  assert.equal(glide.now.altitude,215*Math.exp(.5))
  const rest={...glide.now}
  glide.step(frame,false)
  assert.deepEqual(glide.now,rest)
})

test('zooming keeps the place under the cursor on every frame',()=>{
  const glide=open(),about:Point=[180,-120]
  const [x,z]=[glide.now.x,glide.now.z],start=glide.now.altitude
  glide.zoom(-.6,about,false)
  for(let i=0;i<40;i++){
    glide.step(frame,false)
    const ratio=glide.now.altitude/start
    assert.ok(Math.hypot(about[0]+(x-about[0])*ratio-glide.now.x,about[1]+(z-about[1])*ratio-glide.now.z)<.2)
  }
})

test('altitude and position stay inside the city',()=>{
  const glide=open()
  glide.zoom(9,[2900,2900],true)
  assert.equal(glide.now.altitude,maxAltitude)
  glide.zoom(-9,undefined,true)
  assert.equal(glide.now.altitude,60)
  for(let i=0;i<400;i++)glide.pan(-1,-1)
  settle(glide)
  assert.ok(Math.abs(glide.now.x)<=3000&&Math.abs(glide.now.z)<=3000)
})

test('a thrown map glides on and stops, a placed one stays',()=>{
  const thrown=open()
  for(let i=0;i<10;i++)thrown.drag(.02,0,frame)
  const released=thrown.now.x
  thrown.release(.01)
  thrown.step(frame,false)
  assert.notEqual(thrown.now.x,released)
  settle(thrown)
  const rest=thrown.now.x
  thrown.step(frame,false)
  assert.equal(thrown.now.x,rest)

  const placed=open()
  for(let i=0;i<10;i++)placed.drag(.02,0,frame)
  const put=placed.now.x
  placed.release(.2)
  settle(placed)
  assert.equal(placed.now.x,put)
})

test('reduced motion jumps to the goal',()=>{
  const glide=open()
  glide.zoom(.3,undefined,false);glide.turn(.5,.05,false);glide.step(frame,true)
  assert.equal(glide.now.altitude,215*Math.exp(.3))
  assert.equal(glide.now.heading,.9)
})

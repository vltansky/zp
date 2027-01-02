// Own process: the mock document loads the winter season into the shared lighting and driving modules.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {sourceHooks} from './sourceHooks.mjs'
import type {Player} from '../src/motion.ts'

// light.ts draws small canvases as it loads and starts fetching images.
const grid=()=>({data:new Uint8ClampedArray(4),width:1,height:1})
const pen=new Proxy({},{get:(_,name)=>name==='getImageData'||name==='createImageData'
  ?(...a:number[])=>({...grid(),data:new Uint8ClampedArray(a.at(-1)!*a.at(-2)!*4)})
  :()=>({addColorStop(){},width:1})})
const element=()=>({width:64,height:64,style:{},getContext:()=>pen,addEventListener(){},removeEventListener(){}})
class Picture{addEventListener(){}removeEventListener(){}decode(){return new Promise(()=>{})}}
Object.assign(globalThis,{Image:Picture,document:{getElementById:()=>null,createElement:element,createElementNS:element}})
sourceHooks()
const {Atmosphere}=await import('../src/light.ts')

// The car and the road under it are drawn every frame. A shadow map that skips
// frames leaves the shadow a step behind, so it flickers at driving speed.
for(const reduced of [false,true])test(`visible actors redraw their shadow every frame, reduced=${reduced}`,()=>{
  const sky=new Atmosphere(new T.Scene(),2048),{shadow}=sky.sun
  sky.reduce(reduced)
  shadow.map=new T.WebGLRenderTarget(1,1)
  const driver={drive:true,x:0,y:0,z:0,yaw:0,world:{height:()=>0}} as unknown as Player
  const at=new T.Vector3(),due:boolean[]=[]
  const frame=(i:number,visible:boolean)=>{
    shadow.needsUpdate=false
    sky.frame(at,i/60,driver,0,[],0,visible)
    return shadow.needsUpdate
  }
  frame(0,true)
  for(let i=1;i<9;i++)due.push(frame(i,true))
  assert.deepEqual(due,Array(8).fill(true))
  // One more redraw erases the last shadow, then the still map can rest.
  assert.deepEqual([frame(9,false),frame(10,false)],[true,false])
})

test('distant page revisions do not dirty the near shadow cache and live driving uses hysteresis',()=>{
  const sky=new Atmosphere(new T.Scene(),2048),{shadow}=sky.sun
  shadow.map=new T.WebGLRenderTarget(1,1)
  const driver={drive:true,x:0,y:0,z:0,yaw:0,world:{height:()=>0}} as unknown as Player
  const cache=(sky as unknown as {shadowCache:{dirty:boolean}}).shadowCache
  const at=new T.Vector3(0,0,0)
  sky.frame(at,0,driver,0,[],1,false,true,false,62,at,1)
  cache.dirty=false
  // Distant skyline page bumps streamRevision (2) without changing nearRevision (1).
  sky.frame(at,0.02,driver,0,[],2,false,true,false,62,at,1)
  assert.equal(cache.dirty,false,'distant streamRevision must not dirty near shadow cache')
  // Moving 7 m stays within the 12 m * 0.625 = 7.5 m hysteresis band.
  at.set(7,0,0)
  sky.frame(at,0.04,driver,0,[],2,false,true,false,62,at,1)
  assert.equal(cache.dirty,false,'sub-threshold driving step must hold cached shadow target')
  // Crossing 7.5 m snaps once to 12 m and dirties the static cache.
  at.set(8,0,0)
  sky.frame(at,0.06,driver,0,[],2,false,true,false,62,at,1)
  assert.equal(cache.dirty,true,'crossing hysteresis threshold must snap and dirty near cache')
  assert.equal(sky.sun.target.position.x,12)
  // A nearby page change (nearRevision 2) dirties the cache immediately.
  cache.dirty=false
  sky.frame(at,0.08,driver,0,[],3,false,true,false,62,at,2)
  assert.equal(cache.dirty,true,'nearRevision change must dirty near shadow cache')
})

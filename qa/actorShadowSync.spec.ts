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
Object.assign(globalThis,{Image:Picture,document:{createElement:element,createElementNS:element}})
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

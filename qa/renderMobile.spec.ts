import assert from 'node:assert/strict'
import test from 'node:test'
import {plantingPixels,rememberPlanting} from '../src/plantingPixels.ts'
import {WarmBudget} from '../src/warmBudget.ts'

test('native coverage survives a phone upload and preserves narrow path gaps',()=>{
  const rgba=new Uint8ClampedArray(4*4*4)
  for(let i=0;i<rgba.length;i+=4)rgba.set([201,0,0,255],i)
  rgba[5]=255
  rgba[60]=130
  const source={width:4,getContext:()=>({getImageData:()=>({data:rgba})})} as unknown as HTMLCanvasElement
  const pixels=plantingPixels(source)
  assert.deepEqual([...pixels],[0,201,201,130])
  source.width=0
  assert.equal(plantingPixels(source),pixels,'synchronous terrain')
  const worker={width:0} as HTMLCanvasElement
  rememberPlanting(worker,pixels)
  assert.equal(plantingPixels(worker),pixels,'terrain worker')
})

test('slow mobile batches back off, recover incrementally and never stall',()=>{
  const budget=new WarmBudget(true,24)
  assert.ok(budget.size<24)
  const initial=budget.size
  budget.record(25)
  assert.ok(budget.size<initial)
  for(let i=0;i<30;i++)budget.record(30)
  assert.equal(budget.size,1)
  for(let i=0;i<100;i++)budget.record(.1)
  assert.equal(budget.size,24)
  const desktop=new WarmBudget(false,24)
  desktop.record(40)
  assert.equal(desktop.size,24)
})

import * as T from 'three'
import {streetRenderer} from '../src/streetRenderer.ts'

for(const fail of [false,true])test('shared renderer restores city state after a street '+(fail?'error':'frame'),()=>{
  const target=new T.WebGLRenderTarget(48,48)
  let active:T.WebGLRenderTarget|null=target,copies=0
  const renderer={
    capabilities:{maxTextureSize:8192},shadowMap:{enabled:true},
    toneMapping:T.CustomToneMapping,toneMappingExposure:1.42,
    getRenderTarget:()=>active,setRenderTarget:(next:typeof active)=>{active=next},
    getDrawingBufferSize:(size:T.Vector2)=>size.set(48,48),properties:{get:()=>({})},
    state:{setScissorTest(){},bindFramebuffer(){}},getContext:()=>({blitFramebuffer(){copies++}}),
    render(){
      // Smoothed like the canvas itself, never into the city's HDR target.
      assert.notEqual(active,target)
      assert.equal(active?.samples,4)
      assert.equal(active?.texture.colorSpace,T.SRGBColorSpace)
      assert.equal(this.toneMapping,T.NoToneMapping)
      assert.equal(this.toneMappingExposure,1)
      assert.equal(this.shadowMap.enabled,false)
      assert.equal(this.capabilities.maxTextureSize,8192)
      if(fail)throw Error('WebGL interrupted')
    }
  }
  const street=streetRenderer(renderer as unknown as T.WebGLRenderer,new T.Scene(),new T.Camera(),{} as HTMLElement,()=>false)
  renderer.capabilities.maxTextureSize=512
  if(fail)assert.throws(street.draw,/WebGL interrupted/)
  else street.draw()
  assert.equal(copies,Number(!fail))
  assert.equal(active,target)
  assert.equal(renderer.toneMapping,T.CustomToneMapping)
  assert.equal(renderer.toneMappingExposure,1.42)
  assert.equal(renderer.shadowMap.enabled,true)
  assert.equal(renderer.capabilities.maxTextureSize,512)
})

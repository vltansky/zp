import assert from 'node:assert/strict'
import {test} from 'node:test'
import type {Face} from '../src/masonry.ts'
import {displayGlass,type ShopBand} from '../src/shopGlass.ts'

function pane(w:number,h:number,band?:ShopBand,film=false){
  // Match the renderer's Float32 attribute, including the rounding near
  // an atlas boundary. A plain JS number would miss a spill to the next cell.
  const uv:number[][]=[]
  const face={batches:{glass:{quad(){}}},vertex(_b:unknown,_p:unknown,_c:number,u:number,v:number){
    uv.push([Math.fround(u),Math.fround(v)])
  }} as unknown as Face
  displayGlass(face,0,0,w,h,6,band,film)
  const code=Math.floor(uv[0][0])-2
  for(const [u,v] of uv){
    assert.equal(Math.floor(u)-2,code)
    assert.equal(Math.floor(v),6)
  }
  return {film:code>=16384,width:code%256/10,height:Math.floor(code%16384/256)/10,u:uv.map(([x])=>x-Math.floor(x))}
}

test('storefront parallax tracks physical dimensions down to the nearest decimetre',()=>{
  for(const [w,h] of [[1.03,2.84],[2.57,2.07],[6.22,3.56],[.34,1.19],[25.5,6.3]]){
    const glass=pane(w,h)
    assert.ok(Math.abs(glass.width-w)<=.051)
    assert.ok(Math.abs(glass.height-h)<=.051)
    assert.ok(glass.u[0]>0&&glass.u[1]<1)
  }
})

test('a six-light window keeps one continuous display across its mullions',()=>{
  let last=0
  for(let i=0;i<6;i++){
    const {width,u}=pane(1.03,2.84,[i,6,6.18])
    assert.equal(width,6.2)
    if(i)assert.equal(u[0],last)
    assert.ok(u[1]>u[0])
    last=u[1]
  }
  assert.ok(last>.99&&last<1)
})

test('office privacy film retains room, width and height through Float32 packing',()=>{
  for(const [w,h] of [[5.02,2.02],[3.14,2.2],[25.5,6.3]]){
    const clear=pane(w,h),frost=pane(w,h,undefined,true)
    assert.ok(frost.film&&!clear.film)
    assert.equal(clear.width,frost.width)
    assert.equal(clear.height,frost.height)
    assert.ok(frost.u[0]>0&&frost.u[1]>.99&&frost.u[1]<1)
  }
})

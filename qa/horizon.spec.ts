import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {coastWeight,projectGranite,reachGrid} from '../src/horizonGrid.ts'

test('the shipped horizon covers the playable bounds at ten metres per pixel',()=>{
  const {bounds:[left,top,right,bottom]}=JSON.parse(readFileSync('data/city.json','utf8'))
  const data=readFileSync('assets/horizon.webp')
  // horizon.py writes lossless WebP. VP8L packs width−1 and height−1 into 14 bits each.
  assert.equal(data.toString('ascii',8,16),'WEBPVP8L')
  assert.equal(data[20],0x2f)
  const size=data.readUInt32LE(21)
  assert.deepEqual([(size&0x3fff)+1,((size>>>14)&0x3fff)+1],
    [Math.ceil((right-left)/10),Math.ceil((bottom-top)/10)],'rebuild assets/horizon.webp with data/horizon.py')
})

test('the shore mask samples texel centres and interpolates across a ten metre step',()=>{
  const pixels=new Uint8Array(16)
  pixels[2]=255
  const weight=(x:number,z:number)=>coastWeight(pixels,2,2,x,z)
  assert.equal(weight(5,5),1)
  assert.equal(weight(10,10),.25)
  assert.equal(weight(15,5),0)
  assert.equal(weight(-1,0),0)
  assert.equal(weight(21,4),0)
})

test('paint the outer bank before the next closer strip without depth sorting',()=>{
  for(const quality of [0,1,2]){
    const {positions,indices}=reachGrid(quality)
    let outer=Infinity
    for(let i=0;i<indices.length;i+=3){
      const r=Math.max(...[0,1,2].map(k=>positions[3*indices[i+k]+1]))
      assert.ok(r<=outer)
      outer=r
    }
    assert.ok(positions[1]>3600)
    assert.ok(outer<310)
    assert.ok(indices.length/3<76000)
  }
})

import {skylineWalls} from '../src/riverSkyline.ts'
import type {Building} from '../src/types.ts'

test('far bank preserves measured footprints and omits unsupported heights',()=>{
  const b:Building={id:-12,type:'apartments',p:[[7,10],[20,10],[20,30],[7,30]]}
  const {positions,indices}=skylineWalls([b,{...b,levels:2},{...b,height:29}],()=>15)
  assert.equal(indices.length,24)
  const point=(k:number)=>Array.from(positions.slice(indices[k]*3,indices[k]*3+3))
  assert.deepEqual(point(0),[7,13,10])
  assert.deepEqual(point(5),[7,Math.fround(44.66),10])
  assert.deepEqual(point(22),point(5))
  assert.deepEqual(point(18),[7,13,30])
})

test('the far bank keeps granite coverage without changing water, trees or elevation',()=>{
  const pixels=new Uint8Array(16).fill(71)
  const stone=new Uint8Array(1089)
  stone[33*2+3]=220
  projectGranite(pixels,2,2,-128,-128,[{i:-1,j:-1,stone}])
  assert.deepEqual([...pixels],[71,71,71,0,71,71,71,220,71,71,71,0,71,71,71,0])
})

test('screen reflections end inside the overlap with distant water',async()=>{
  const {mirroredWater}=await import('../src/waterMirror.ts')
  const {blendRiver,waterOverlapEnd}=await import('../src/riverWater.ts')
  assert.ok(blendRiver.includes(`,${waterOverlapEnd}.,reach)`))
  assert.ok(mirroredWater.includes(`,${waterOverlapEnd}.,length(p))`))
})

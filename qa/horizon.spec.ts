import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bankProfile,coastWeight,projectGranite,reachGrid} from '../src/horizonGrid.ts'
import {surveyCity} from './surveyCity.ts'

test('the shipped horizon covers the playable bounds at ten metres per pixel',()=>{
  const {bounds:[left,top,right,bottom]}=surveyCity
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

test('nearby towers shelter lower skyline corners without changing open rooflines or window codes',()=>{
  const b:Building={id:100,type:'apartments',levels:9,p:[[0,0],[32,0],[32,12],[0,12]]}
  const next:Building={...b,id:101,p:[[37,0],[59,0],[59,12],[37,12]]}
  const plain=skylineWalls([b],()=>0),pair=skylineWalls([b,next],()=>0)
  const reversed=skylineWalls([next,b],()=>0)
  assert.deepEqual(pair.tint.slice(0,plain.tint.length),reversed.tint.slice(plain.tint.length))
  assert.deepEqual(pair.positions.slice(0,plain.positions.length),plain.positions)
  assert.deepEqual(pair.grid.slice(0,plain.grid.length),plain.grid)
  assert.ok(pair.tint[4]<pair.tint[0]&&pair.tint[0]<plain.tint[0])
  assert.deepEqual(pair.tint.slice(8,16),plain.tint.slice(8,16))
  for(let i=3;i<plain.tint.length;i+=4)assert.equal(pair.tint[i],plain.tint[i])
  const remote=skylineWalls([b,{...next,p:next.p.map(([x,z])=>[x+100,z])}],()=>0)
  assert.deepEqual(remote.tint.slice(0,plain.tint.length),plain.tint)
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

test('bank reflections use the local water level and ignore land on the near side',()=>{
  const width=17,center=8,profile=new Float32Array(128)
  for(const level of [14.5,48.5]){
    const pixels=new Uint8Array(width*width*4)
    function set(x:number,z:number,altitude:number,cover=0){
      const k=4*((center+z)*width+center+x)
      pixels[k]=altitude*2
      pixels[k+1]=cover
    }
    set(1,0,level+20)
    for(let i=2;i<=5;i++)set(i,0,level,255)
    set(6,0,level+6)
    set(0,1,level,255)
    set(0,2,level+9)
    bankProfile(pixels,width,width,85,85,profile)
    assert.ok(Math.abs(profile[0]-.1)<.00001)
    assert.equal(profile[32],0)
    assert.equal(profile[64],0)
    assert.ok(profile.every(Number.isFinite))
  }
  bankProfile(new Uint8Array(4),1,1,-200,-200,profile)
  assert.ok(profile.every(s=>s===0))
})

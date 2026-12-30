import {test} from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

test('the 2016 taxi number stays on the short roof edge of the tall wing at every LOD',async()=>{
  const {place,batches,Face}=await importSource(`
    export {place} from './src/places/sobornyi179.ts'
    export {batches,Face} from './src/masonry.ts'`)
  const city:City=surveyCity
  const building=city.buildings.find(b=>b.id===430220907)!
  const [[id,{facade}]]=place.buildings
  assert.equal(id,building.id)
  for(const lod of [0,1,2]){
    const b=batches(),expected=batches()
    assert.equal(facade({building,b,lod,top:25}),false)
    const f=new Face(building.p[3],building.p[2],expected)
    f.text('ТР',0,0,1,0)
    f.text('1558',f.length/2+1,26.22,1.69,-.2)
    if(lod<2)f.text('РАДІО-ТАКСІ',0,0,1,0)
    assert.deepEqual(b.sign.uvs,expected.sign.uvs)
    assert.deepEqual(b.sign.positions.slice(24,72),expected.sign.positions.slice(24,72))
    assert.ok(b.plain.positions.length>0)
  }
})

test('179 has a two-tier loggia, flanking balconies and an open end balcony above the shop row',async()=>{
  const {place,batches,Face}=await importSource(`
    export {place} from './src/places/sobornyi179.ts'
    export {batches,Face} from './src/masonry.ts'`)
  const building=surveyCity.buildings.find(b=>b.id===430220907)!
  const [[,{facade,upperBay}]]=place.buildings
  for(const lod of [0,1,2]){
    const b=batches()
    assert.equal(facade({building,b,lod,top:18.16}),false)
    for(const [edge,offsets] of [[1,[-5.5,0,5.5]],[2,[0]]] as const){
      assert.ok(upperBay?.(edge,0))
      const f=new Face(building.p[edge+1],building.p[edge],b)
      const p=b.plain.positions,hits=new Set()
      for(let i=0;i<p.length;i+=3){
        const x=p[i]-f.x,z=p[i+2]-f.z,d=z*f.u-x*f.v
        if(d<.85||p[i+1]<5||p[i+1]>17)continue
        for(const at of offsets)if(Math.abs(x*f.u+z*f.v-f.length/2-at)<1.9)hits.add(at)
      }
      assert.equal(hits.size,offsets.length)
    }
    assert.ok(!upperBay(3,0))
  }
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'
import type {City} from '../src/types.ts'

test('the 2016 taxi number stays on the short roof edge of the tall wing at every LOD',async()=>{
  const {place,batches,Face}=await importSource(`
    export {place} from './src/places/sobornyi179.ts'
    export {batches,Face} from './src/masonry.ts'`)
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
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

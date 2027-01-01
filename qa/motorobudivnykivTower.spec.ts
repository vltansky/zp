import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'
import {visibleFronts} from '../src/storefronts.ts'
import {inside} from '../src/geography.ts'

test('the Ivanova lantern stays above the corner and keeps the original shops and flats',async()=>{
  const {world}=packedWorld
  const building=world.city.buildings.find(b=>b.id===161851491)!
  assert.ok([...visibleFronts(building)!.values()].flat().some(s=>s.name==='Золотий ключик'))
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {cap} from './src/roofline.ts'
    export function render(building,lod){
      const b=batches()
      const replaces=buildingHooks.get(building.id).facade({building,top:16,lod,b,cap})
      return {replaces,xyz:[...b.plain.positions,...b.glass.positions]}
    }`)
  for(const lod of [0,1,2]){
    const {replaces,xyz}=render(building,lod)
    assert.equal(replaces,false)
    assert.ok(xyz.every(Number.isFinite))
    let top=0
    for(let i=0;i<xyz.length;i+=3){
      assert.ok(inside(xyz[i],xyz[i+2],building.p))
      assert.ok(xyz[i+1]>15.8)
      top=Math.max(top,xyz[i+1])
    }
    assert.ok(Math.abs(top-24.15)<.001)
  }
  for(const [x,z] of [[6698,2071],[6691,2094],[6675,2135]])assert.ok(!world.wall(x,z,1.2))
})

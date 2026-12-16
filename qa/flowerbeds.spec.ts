import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Area,City} from '../src/types.ts'
import {inArea,World} from '../src/geography.ts'
import {gardenType,plants,festivalXY} from '../src/plantingPlan.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const w=new World(city)
const beds=city.areas.filter(a=>gardenType(a)==='flowers')
test('all mapped beds including the two rows opposite the administration survive import',()=>{
  assert.equal(beds.length,35)
  assert.equal(new Set(beds.map(a=>a.id)).size,35)
  assert.equal(beds.filter(a=>a.id!==undefined&&a.id>=915605010&&a.id<=915605028).length,19)
  assert.equal(city.areas.filter(a=>gardenType(a)==='civic').length,2)
  assert.equal(city.areas.filter(a=>gardenType(a)==='civic'&&inArea(...festivalXY(0,32),a)).length,0)
})
test('borders follow polygons, preserve holes, and keep the same positions after streaming',()=>{
  const ring:Area={type:'flowerbed',id:42,p:[[0,0],[8,0],[8,7],[0,7]],holes:[[[1,1],[1,6],[6,6],[6,1]]]}
  const samples=plants(ring)
  assert.ok(samples.length>10)
  assert.deepEqual(plants(structuredClone(ring)),samples)
  assert.ok(samples.every(({x,z})=>inArea(x,z,ring)))
  for(const a of beds){
    const ps=plants(a)
    assert.ok(ps.length>0)
    assert.ok(ps.every(({x,z})=>inArea(x,z,a)&&w.near(x,z).areas.includes(a)))
  }
})

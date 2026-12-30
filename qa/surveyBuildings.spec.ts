import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {flatten,load} from './cityFacts.mjs'
import {packedWorld} from './packedWorld.ts'
import {streetPlan} from '../src/streetProfile.ts'
import {observations,surveyHouses,compareHouse} from '../src/surveyBuildings.ts'

const seen=flatten(load().filter(b=>['block-walls','floors-disagreement','kosmichna-98'].includes(b.batch)))
const w=packedWorld.world
const houses=surveyHouses(w.city.buildings,JSON.parse(readFileSync('data/addresses.json','utf8')))

test('Inspection targets preserve capture year, uncertain readings and occlusions',()=>{
  assert.deepEqual(houses.map(h=>h.way).sort(),[...new Set(seen.map(o=>o.way))].sort())
  for(const o of seen){
    const fact=observations(o.way)
    assert.equal(fact[o.fact],o.value,o.way+' '+o.fact)
    assert.equal(fact.captured,o.captured)
    if(o.fact==='levels')assert.equal(fact.uncertain,o.sure===false)
  }
  assert.equal(houses.find(h=>h.way===60908530)?.name,'Головпоштамт')
  assert.ok(houses.find(h=>h.way===143232568)?.name.includes('Яценка, 14-А'))
})

test('Each inspection target has a visible pin, its own footprint and exactly its recorded rows',()=>{
  for(const h of houses){
    const plan=streetPlan(w,h),[x,y]=plan.project(h.p)
    assert.ok(Math.abs(x-plan.middle)<=190&&y>=-137&&y<=155,h.name)
    const b=plan.buildings.find(b=>b.id===h.way)
    assert.ok(b,h.id)
    const record=compareHouse(b)
    const rows=seen.filter(o=>o.way===h.way)
    assert.equal(record.rows.length,rows.length)
    assert.equal(record.estimated,rows.some(o=>o.sure===false||o.value===null))
    for(const [,observed,drawn] of record.rows){
      assert.ok(drawn&&drawn!=='undefined')
      if(!record.estimated)assert.equal(drawn,observed,h.name)
    }
  }
})

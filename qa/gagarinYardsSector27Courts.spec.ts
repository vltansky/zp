import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {gagarinCourtPaving,onGagarinCourt} from '../src/gagarinYardsSector27Courts.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))

test('the two paved surrounds keep both existing basin footprints and planted ground',()=>{
  for(const way of [214625973,414358447]){
    const basin=city.items.find(i=>i.basin?.way===way)?.basin
    assert.ok(basin)
    assert.ok(basin.ring.every(p=>onGagarinCourt(...p)),String(way))
  }
  assert.equal(onGagarinCourt(2377,1225),false)
  assert.equal(onGagarinCourt(2366,1092),false)
})

test('the three residential segments stay local and span their tile gutters',()=>{
  const visibleCourts:Point[]=[[2462,1193],[2443,1274],[2626,1359]]
  for(const point of visibleCourts)assert.ok(onGagarinCourt(...point),String(point))
  assert.equal(onGagarinCourt(2658,1372),false)
  assert.equal(onGagarinCourt(2436,1247),false)
  const junction=gagarinCourtPaving(2431,1151,2561,1281).find(c=>c.bottom>1280)
  assert.ok(junction)
  assert.ok(gagarinCourtPaving(2431,1279,2561,1409).includes(junction))
})

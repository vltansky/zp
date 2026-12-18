import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inArea} from '../src/geography.ts'
import type {City} from '../src/types.ts'
import {promenade,basinKind} from '../src/boulevard.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))

test('the promenade connects the clock and the two square jets without paving the parking strip',()=>{
  const pools=city.areas.filter(a=>basinKind(a))
  assert.equal(pools.length,8)
  assert.equal(pools.filter(a=>basinKind(a)==='jet').length,2)
  assert.equal(pools.filter(a=>basinKind(a)==='hearts').length,1)
  for(const a of pools)for(const [x,z] of a.p)assert.ok(inArea(x,z,{type:'pedestrian',p:promenade}),[x,z].join(','))
  const strip=city.areas.find(a=>a.parking?.id===804240755)!
  for(const [x,z] of strip.parking!.cars)assert.ok(!inArea(x,z,{type:'pedestrian',p:promenade}))
})

test('only the four elongated rectangular basins have rows of upright jets',async()=>{
  const {poolJets}=await import('../src/boulevard.ts')
  const rows=city.areas.filter(a=>poolJets(a).length)
  assert.equal(rows.length,4)
  for(const a of rows){
    const points=poolJets(a)
    assert.equal(points.length,3)
    for(const p of points)assert.ok(inArea(...p,a))
    assert.ok(Math.hypot(points[0][0]-points[2][0],points[0][1]-points[2][1])>4)
  }
})

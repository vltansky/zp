import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {vinterId} from '../src/places/scenery/vinterPlan.ts'

const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))

test('the block on площа Енергетиків keeps the height read from the 2016 views',()=>{
  const found=w.city.buildings.filter(b=>b.id===vinterId)
  assert.equal(found.length,1)
  const [b]=found
  assert.equal(b.levels,3)
  // Cornice about 15 m above the pavement at the Гребельна end.
  const grade=b.p.reduce((sum,p)=>sum+w.height(...p),0)/b.p.length
  const cornice=grade+b.height!-w.height(-2375,-2694)
  assert.ok(cornice>13&&cornice<16.5,String(cornice))
  // The two street fronts the place file draws are told apart by length.
  const long=b.p.map((p,i)=>Math.hypot(b.p[(i+1)%b.p.length][0]-p[0],b.p[(i+1)%b.p.length][1]-p[1]))
  assert.equal(long.filter(l=>l>95).length,1)
  assert.equal(long.filter(l=>l>49&&l<51).length,1)
})

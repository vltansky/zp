import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {festivalPlan,sampleSection,surveyAxes} from '../src/streetProfile.ts'

test('Survey uses local metres on a rotated street',()=>{
  const axes=surveyAxes([8,1],[11,5])
  assert.equal(axes.len,5)
  assert.deepEqual(axes.at(5,5),[7,8])
  assert.ok(axes.project([7,8]).every(n=>Math.abs(n-5)<1e-10))
  assert.throws(()=>surveyAxes([1,2],[1,2]))
})

test('Unknown surfaces stay separate from walks and adjacent roads',()=>{
  assert.deepEqual(sampleSection(t=>t<0?'walk':t<1?33:t<2?34:'unknown'),[
    {from:-40,to:0,kind:'walk'},{from:0,to:1,kind:33},
    {from:1,to:2,kind:34},{from:2,to:52,kind:'unknown'}
  ])
})

test('The festival section faces the fountain and crosses both directions of Sobornyi',()=>{
  const plan=festivalPlan(new World(JSON.parse(readFileSync('data/city.json','utf8'))))
  const [s,t]=plan.project(plan.fountain!.p)
  assert.ok(Math.abs(s-76)<1&&t>52)
  assert.equal(plan.areas.filter(a=>a.type==='flowerbed').length,19)
  assert.equal(plan.areas.filter(a=>a.type==='pedestrian').flatMap(a=>a.holes??[]).length,2)
  assert.ok(plan.section(76).some(r=>r.kind==='plaza'&&r.from>25&&r.to===52))
  assert.ok(Array.from({length:151},(_,i)=>plan.section(i)).some(runs=>runs.some(r=>r.kind==='flowerbed')))
  for(const pos of [0,38,76,110,Math.floor(plan.len)]){
    const runs=plan.section(pos)
    for(const id of [163094772,163094766]){
      const span=runs.find(r=>r.kind===id)!
      assert.ok(Math.abs(span.to-span.from-10.05)<.2)
    }
    assert.ok(runs.some(r=>r.kind==='walk'))
  }
})

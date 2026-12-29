import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import views from '../qa/quarterViews.json' with {type:'json'}
import {damArrival} from '../src/damba.ts'
import {World} from '../src/geography.ts'
import {streetPlan,sampleSection,surveyAxes} from '../src/streetProfile.ts'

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
  const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const plan=streetPlan(w,w.city.places.find(p=>p.id==='festival')!)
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

test('Every playable arrival has a visible marker and a ground-level survey section',()=>{
  const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  for(const place of w.city.places){
    const plan=streetPlan(w,place)
    const [s,t]=plan.project(plan.arrival.p)
    if(place.id==='damba'){
      assert.deepEqual(plan.arrival.p,[damArrival.x,damArrival.z])
    }
    if(place.id==='april'){
      const view=views.find(v=>v.id===place.id)!
      assert.deepEqual(plan.arrival.p,[view.x,view.z])
      const [x,z]=plan.arrival.target
      assert.ok(Math.abs(Math.atan2(x-view.x,view.z-z)-view.yaw)<1e-6)
    }
    assert.ok(Math.abs(s-plan.middle)<190&&Math.abs(t)<135,place.id)
    assert.ok(plan.len>=25&&plan.len<151&&!plan.road.bridge,place.id)
    assert.ok(plan.roads.includes(plan.road),place.id)
    assert.equal(!!plan.fountain,place.id==='festival')
    for(const station of [0,Math.floor(plan.middle),Math.floor(plan.len)]){
      const runs=plan.section(station)
      assert.equal(runs.find(r=>r.from<=0&&r.to>0)?.kind,plan.road.id,place.id)
      assert.equal(runs[0].from,-40)
      assert.equal(runs.at(-1)?.to,52)
    }
  }
})

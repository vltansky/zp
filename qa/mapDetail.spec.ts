import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'
import type {MapDetail} from '../src/mapDetail.ts'
import {surveyCity} from './surveyCity.ts'
import {surveyWith} from './surveyWith.ts'

const city:City=surveyCity
const details:MapDetail[]=surveyWith('details').city.details!
test('the added layer keeps mapped sources separate and preserves manual approaches',()=>{
  const w=surveyWith('details').world
  assert.equal(new Set(details.map(r=>r.id)).size,details.length)
  assert.ok(details.filter(r=>r.id.startsWith('ts/')).length>150)
  // Ten permits on the river walk stood empty in August 2016 (veselyi-rodzher.md).
  const kept=new Map(w.city.details!.map(r=>[r.id,r]))
  // One further kiosk record stands for the whole fuel roof at Peremohy 74-А.
  const removed=details.filter(r=>r.kind==='kiosk'&&!kept.has(r.id))
  assert.equal(removed.length,11)
  assert.ok(removed.some(r=>r.id==='osm/w162942168')&&kept.has('fuel/162942168'))
  for(const r of details){
    assert.ok(!['ts/1848','ts/1890'].includes(r.id))
    for(const [x,z] of r.p)assert.ok(Number.isFinite(x+z))
    // Surveyed rows move a permit to its front on the photographs (hospitalRow.ts).
    const kiosk=r.kind==='kiosk'&&kept.get(r.id)
    if(kiosk)assert.ok(w.wall(...kiosk.p[0],.32),r.id)
  }
  for(const p of w.city.places)assert.equal(w.wall(...p.p,1.3),false,p.id)
  assert.ok(!w.wall(-.9,-153.05,.32))
})
test('a kiosk straddles a tile, while a long fence renders locally and leaves its gap open',()=>{
  const w=new World({...city,buildings:[],details:[
    {id:'ts/1',kind:'kiosk',p:[[127.9,100]],area:8,angle:0},
    {id:'osm/w1',kind:'fence',p:[[12,40],[382,40]]},
    {id:'osm/w2',kind:'wall',p:[[387,40],[520,40]]}
  ]})
  assert.ok(w.wall(129.32,100,.32))
  assert.ok(!w.wall(130.5,100,.32))
  for(const x of [12,127.95,128.05,256,382,387,519])assert.ok(w.wall(x,40,.32))
  assert.ok(!w.wall(384.5,40,.93))
  assert.ok(w.near(180,40).details.some(r=>r.kind==='fence'))
})

test('every accepted mapped play area emits equipment in a near tile',async()=>{
  const {drawPlay}=await import('../src/detailPlay.ts')
  let draws=0
  const stamp=()=>{draws++}
  const batch={stamp,rod:stamp,block:stamp,shadow:stamp} as unknown as import('../src/street.ts').Batch
  const missing=[]
  for(const d of details)if(['playground','pitch'].includes(d.kind)){
    draws=0
    drawPlay(batch,d,()=>0,0)
    if(!draws)missing.push(d.id)
  }
  assert.deepEqual(missing,[])
})
// OSM 2025: these lift_gate nodes belong to no highway or barrier way
// (data/osm_details.py stray_gate), so they stood on open asphalt (issue #32).
test('stray gate pins off every way stay out of the layer',()=>{
  for(const id of ['osm/n1029536459','osm/n1305028846','osm/n4253323126'])
    assert.equal(details.some(r=>r.id===id),false,id)
  assert.ok(details.some(r=>r.id==='osm/n3881938165'),'surveyed ECO boom stays')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {pavedFronts,shopfronts} from '../src/storefronts.ts'
import type {City} from '../src/types.ts'

// Every ruined or abandoned outline in the import window (data/ruins.json,
// docs/places/ruins-2016.md). prepare.py refuses an unreviewed candidate.
interface Review {id:number;decision:'stood'|'gone';type?:string;levels?:number;abandoned?:true;signs?:false;what:string}
const read=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
const city:City=read('../data/city.json')
const {ruins}=read('../data/ruins.json') as {ruins:Review[]}
new World(city)
const byId=new Map<number,City['buildings']>()
for(const b of city.buildings)byId.set(b.id,[...byId.get(b.id)??[],b])
const [west,north,east,south]=city.bounds
// Outlines whose first vertex lies inside the render bounds. Five candidates
// sit in the wider import window and are cut off by clipping.
const inBounds=new Set([60905875,154384918,162939766,199519505,354029978,354837095,469896875,
  803669914,803669915,803669916,803669917,881569348,881569349,1243760471,1243760472,
  1350643077,1351216795,1351216796,1351244812,1351247878])

test('every reviewed ruin is listed once with a source and a decision',()=>{
  assert.equal(ruins.length,23)
  assert.equal(new Set(ruins.map(r=>r.id)).size,ruins.length)
  for(const r of ruins){
    assert.ok(r.decision==='stood'||r.decision==='gone',String(r.id))
    assert.ok(r.what.length>20,String(r.id))
    if(r.decision==='gone')assert.ok(!r.type&&!r.abandoned&&!r.levels,String(r.id))
  }
  assert.ok(west<east&&north<south)
})

test('period buildings are drawn and later or collapsed ruins are not',()=>{
  for(const r of ruins){
    const drawn=byId.get(r.id)??[]
    if(r.decision==='gone'){
      assert.equal(drawn.length,0,`${r.id} ${r.what}`)
      continue
    }
    if(!inBounds.has(r.id)&&!drawn.length)continue
    assert.ok(drawn.length,`${r.id} stood in 2014–2016`)
    for(const b of drawn){
      assert.notEqual(b.type,'ruins')
      if(r.type)assert.equal(b.type,r.type)
      if(r.levels)assert.equal(b.levels,r.levels)
      assert.equal(b.abandoned,r.abandoned)
    }
  }
  for(const id of [199519505,469896875,1350643077,60905875,354029978])assert.ok(byId.has(id),String(id))
  assert.ok(!city.buildings.some(b=>b.type==='ruins'))
})

test('the «Россия» restaurant has its mapped storeys and no sign',()=>{
  const [rossiya]=byId.get(469896875)!
  assert.equal(rossiya.levels,3)
  assert.equal(rossiya.abandoned,true)
  for(const b of city.buildings.filter(b=>b.abandoned)){
    assert.ok(!b.name&&!b.shop&&!b.amenity&&!b.tourism,String(b.id))
    assert.equal(pavedFronts(b),undefined,String(b.id))
  }
  for(const r of ruins.filter(r=>r.signs===false))
    for(const b of byId.get(r.id)??[])assert.ok(!b.name&&!b.amenity&&!shopfronts.has(b),String(r.id))
})

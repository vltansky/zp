import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolvedOutlines} from '../src/outlines.ts'
import {World,inside} from '../src/geography.ts'
import type {City,Building,Point} from '../src/types.ts'

const data:City=JSON.parse(readFileSync('data/city.json','utf8'))
const w=new World(data)
const find=(id:number)=>w.city.buildings.find(b=>b.id===id)!

test('a single shell owns glass, collision and the entrance in each reviewed overlap',()=>{
  for(const [owner,duplicate] of [[506983650,60905919],[5674894,5674897],[877446072,354665480]]){
    const kept=find(owner)
    assert.ok(kept)
    assert.ok(data.buildings.some(b=>b.id===duplicate))
    assert.ok(!find(duplicate))
    const [x,z]=kept.p[0]
    assert.ok(!w.near(x,z).walls.some(b=>b.id===duplicate))
  }
  assert.deepEqual(find(5674894).entrances,[[2425.35,2186.38]])
  for(const manual of [138150860,164372305,312042971,92417267])assert.ok(find(manual))
})

test('Sobornyi 156 and Dontsova 4 share just a party wall, with three lane approaches to 4',()=>{
  const long=find(112577443),wing=find(1285137003)
  assert.equal(long.number,'156')
  assert.equal(wing.number,'4')
  const mid:Point=[2618,1474]
  assert.ok(inside(...mid,wing.p))
  assert.ok(!inside(...mid,long.p))
  assert.equal(long.p.filter(p=>wing.p.some(([x,z])=>x===p[0]&&z===p[1])).length,2)
  assert.equal(w.doors.get(wing)?.length,3)
  assert.equal(data.buildings.find(b=>b.id===long.id)!.p.length,6)
})

test('a changed source ring, new entrance or missing counterpart cancels the review',()=>{
  const a=data.buildings.find(b=>b.id===60905919)!,b=find(506983650)
  const edited:Building={...a,p:[[0,0],...a.p.slice(1)]}
  assert.deepEqual(resolvedOutlines([edited,b]),[edited,b])
  assert.equal(resolvedOutlines([{...a,entrances:[a.p[0]]},b]).length,2)
  assert.deepEqual(resolvedOutlines([a]),[a])
  assert.equal(resolvedOutlines(w.city.buildings).length,w.city.buildings.length)
})

test('the fitted stair row of 156 faces the service lane and never opens into the shops',()=>{
  const doors=w.doors.get(find(112577443))??[]
  assert.equal(doors.length,5)
  for(const {p,to,source} of doors){
    assert.equal(source,'lane')
    assert.ok(to&&to[0]>p[0]&&to[1]<p[1])
  }
})

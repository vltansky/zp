import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {shopfronts} from '../src/storefronts.ts'
import {courtArches} from '../src/courtyardArchPlan.ts'
import {alleyEnds,overlap} from '../src/alleyPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const w=new World(city)
test('a close parallel return covers most of an end wall from outside',()=>{
  const face={a:[0,0] as Point,end:[12,0] as Point,length:12}
  assert.equal(overlap(face,[13,4],[-1,4]),4)
  for(const [a,b] of [[[12,-4],[0,-4]],[[12,4],[8,4]],[[12,4],[0,7]],[[12,10],[0,10]],[[0,4],[12,4]]] as [Point,Point][])
    assert.equal(overlap(face,a,b),undefined)
})
test('alley planning crosses page boundaries without taking a doorway, retail or passage',()=>{
  let count=0,seams=0
  for(const b of w.city.buildings)for(const [a,plan] of alleyEnds.get(b)??[]){
    count++
    assert.ok(!shopfronts.get(b)?.has(a)&&!courtArches.has(b))
    assert.ok(plan.depth>=2&&plan.depth<=8)
    if(w.owners.get(plan.other)!==w.owners.get(b))seams++
  }
  assert.ok(seams>0&&count>=25)
  for(const id of [60905833,163552835,353755044])assert.ok(alleyEnds.get(w.city.buildings.find(b=>b.id===id)!)?.size)
})

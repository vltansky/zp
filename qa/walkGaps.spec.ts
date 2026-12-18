import {test} from 'node:test'
import assert from 'node:assert/strict'
import {walkGaps} from './walkGaps.ts'

test('The gap survey carries distance over bends, ignoring coincident vertices',()=>{
  const gaps=walkGaps([[0,0],[0,0],[0,14],[14,14]],()=>true)
  assert.equal(gaps.length,1)
  assert.equal(gaps[0].length,28)
  assert.deepEqual(gaps[0].middle,[0,14])
  assert.deepEqual(gaps[0].start,[0,2])
})
test('No gap bridges an occupied station or extends past a path end',()=>{
  const gaps=walkGaps([[0,0],[82,0]],([x])=>x<40||x>44)
  assert.deepEqual(gaps.map(g=>g.length),[40,36])
  assert.deepEqual(walkGaps([[0,0],[23,0]],()=>true),[])
})

test('The second sweep changes sections without forgetting an older visit',async()=>{
  const {nextGaps}=await import('./walkGaps.ts')
  const gap=(road:number,x:number,length:number)=>({road,anchor:'one',middle:[x,0] as [number,number],length})
  const input=[gap(9,0,70),gap(4,60,45),gap(3,61,45),gap(5,215,30)]
  assert.deepEqual(nextGaps(input,[]).map(s=>s.road),[9])
  assert.deepEqual(nextGaps(input,[input[0].middle]).map(s=>s.road),[3])
  assert.deepEqual(nextGaps(input,[[0,0],[60,0]]).map(s=>s.road),[5])
  assert.deepEqual(nextGaps(input,[[0,0],[60,0],[215,0]]),[])
})

test('survey distinguishes a paved apron from a park walk and a sidewalk at the same landmark',async()=>{
  const {gapContext}=await import('./walkGaps.ts')
  const square={type:'pedestrian',p:[[0,0],[50,0],[50,40],[0,40]]} as const
  const context=(x:number,z:number,footway?:string)=>gapContext([x,z],footway,[{...square,p:square.p.map(([u,v])=>[u,v])}])
  assert.equal(context(24,24,'sidewalk'),'apron')
  assert.equal(context(1,1,'sidewalk'),'sidewalk')
  assert.equal(context(80,80),'walk')
})

test('flag a cinema entrance inside a long gap even when its midpoint is past the steps',()=>{
  const [approach]=walkGaps([[1799.77,941.01],[1735,890.64]],()=>true)
  assert.equal(approach.entrance,true)
  const [ordinary]=walkGaps([[1799.77,941.01],[1760,910.08]],()=>true)
  assert.equal(ordinary.entrance,false)
})

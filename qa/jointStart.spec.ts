import assert from 'node:assert/strict'
import {test} from 'node:test'
import {every,marked,nextStart,ring,starter} from '../src/discover/joint.ts'
import {challenges} from '../src/discover/challenges.ts'

const noon=Date.UTC(2026,11,30,12,0)
test('every game finds the same start, and every route gets its turn',()=>{
  const a=nextStart(noon+1,challenges.length)
  assert.equal(a.at,noon+every)
  assert.deepEqual(nextStart(noon+every-1,challenges.length),a)
  assert.equal(nextStart(noon+every,challenges.length).at,noon+2*every)
  const seen=new Set(challenges.map((_,i)=>nextStart(noon+i*every,challenges.length).index))
  assert.equal(seen.size,challenges.length)
})
test('who waits at the start goes with the clock, who passes by does not',()=>{
  const s=starter(),plan=nextStart(noon,5),step=(now:number,x=0,ready=true)=>s.step(now,now<plan.at?plan:nextStart(now,5),[0,0],x,0,ready)
  assert.equal(step(plan.at-marked-1000),undefined,'too early')
  assert.equal(step(plan.at-60_000),'there')
  assert.equal(step(plan.at-59_000),undefined)
  assert.equal(step(plan.at-9_000),'count')
  assert.equal(step(plan.at-8_000),undefined)
  assert.equal(step(plan.at+100),'go')
  assert.equal(step(plan.at+200),undefined,'once')
  assert.equal(step(plan.at-60_000,ring+1),undefined)
  assert.equal(step(plan.at+100),undefined,'only passed by')
  assert.equal(step(plan.at-5_000),'count')
  assert.equal(step(plan.at+100,0,false),undefined,'left the car')
  assert.equal(step(plan.at-5_000),'count')
  assert.equal(step(plan.at+60_000),undefined,'the tab slept')
})

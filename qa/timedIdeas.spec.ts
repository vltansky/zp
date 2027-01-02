import assert from 'node:assert/strict'
import {test} from 'node:test'
import {nearest,nextIdea,plan} from '../src/timedIdeas.ts'

test('ideas come in order, apart from each other, and never for something already found',()=>{
  const last=plan.at(-1)![1],none=new Set<string>()
  assert.ok(last<=300,'before a phone visit of seven minutes is over')
  assert.equal(nextIdea(10,99,none),undefined)
  assert.equal(nextIdea(50,99,none),'map')
  assert.equal(nextIdea(130,10,new Set(['map'])),undefined,'not right after another')
  assert.equal(nextIdea(130,99,new Set(['map'])),'task')
  assert.equal(nextIdea(130,99,new Set(['map','task'])),undefined)
  assert.equal(nextIdea(300,99,new Set(['map','task'])),'friend')
  assert.equal(nextIdea(900,99,new Set(['map','task','friend'])),undefined)
})
test('the nearest game is the one to drive to, not the one the player stands on',()=>{
  const list=[{p:[0,10]},{p:[300,0]},{p:[0,900]}] as {p:[number,number]}[]
  assert.deepEqual(nearest(list,0,0),{item:list[1],far:300})
  assert.equal(nearest([],0,0),undefined)
})

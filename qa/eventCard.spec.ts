import assert from 'node:assert/strict'
import test from 'node:test'
import {countdown,crowd,due,soon,teller,type Happening} from '../src/discover/happening.ts'

const at=(id:Happening['id'],x:number,time:number,live=false):Happening=>({id,icon:'',short:'',title:'',note:'',p:[x,0],near:50,at:time,live})

test('the soonest start comes first, and the closest of those that start together',()=>{
  const list=[at('match',900,300_000),at('start',200,300_000),at('start',10,700_000)]
  assert.deepEqual(due(list,0,300_001,[0,0]).map(h=>h.p[0]),[200,900])
  assert.deepEqual(due(list,300_000,300_001,[0,0]),[],'one that has begun is not ahead any more')
  assert.ok(soon(at('match',0,0,true),60_000),'a match that is on stays in the list')
  assert.ok(!soon(at('match',0,40*60_000),0))
  assert.equal(countdown(252_000),'4:12')
  assert.equal(countdown(59_100),'1:00')
})
test('each start gets one card, then a timer, and a closed one stays silent',()=>{
  const t=teller()
  assert.deepEqual(t.step(.25,undefined),{stage:'none',fresh:false})
  assert.deepEqual(t.step(.25,100),{stage:'card',fresh:true})
  assert.deepEqual(t.step(6,100),{stage:'card',fresh:false})
  assert.equal(t.step(6,100).stage,'timer')
  t.step(1,undefined)
  assert.deepEqual(t.step(.25,100),{stage:'timer',fresh:false},'a pause does not repeat the card')
  assert.ok(t.step(.25,200).fresh)
  t.close()
  assert.equal(t.step(.25,200).stage,'none')
  assert.equal(t.step(.25,300).stage,'card','the next start is told again')
})
test('company is three players together and not the ones beside the player',()=>{
  const group=[{x:500,z:0},{x:530,z:0},{x:510,z:20}]
  assert.equal(crowd(group.slice(0,2),[0,0]),undefined)
  assert.equal(crowd([...group,{x:2000,z:0}],[0,0])!.count,3)
  assert.equal(crowd(group,[505,0]),undefined)
})

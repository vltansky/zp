import assert from 'node:assert/strict'
import test from 'node:test'
import {apply,bearing,dinner,purse,stops,trip,waitFor} from '../src/summerTrip.ts'

test('a pair can act in either order without duplicating earnings, meals or tickets',()=>{
  const t=trip()
  assert.ok(!apply(t,1,'tickets',0))
  assert.ok(!apply(t,0,'step1',0))
  for(const s of [1,0] as const){
    assert.ok(apply(t,s,'step0',0))
    assert.ok(apply(t,s,'step1',0))
    assert.ok(!apply(t,s,'step1',0))
    if(s===1)assert.ok(!apply(t,s,'step2',0))
  }
  assert.equal(purse(t),80)
  for(const s of [0,1] as const){
    assert.ok(apply(t,s,'step2',0))
    assert.ok(apply(t,s,'step3',0))
  }
  assert.equal(purse(t),40)
  assert.ok(!apply(t,1,'step4',0))
  assert.ok(apply(t,0,'step4',0))
  assert.ok(!apply(t,0,'step5',0))
  assert.ok(apply(t,1,'step4',0))
  assert.match(waitFor(t,0,4000),/1 с/)
  assert.equal(waitFor(t,0,5000),'')
  assert.ok(apply(t,0,'step5',5000))
  assert.ok(!apply(t,0,'step6',5000))
  assert.ok(apply(t,1,'step5',10000))
  for(const s of [1,0] as const)assert.ok(apply(t,s,'step6',11000))
  assert.ok(dinner(t))
  assert.ok(apply(t,0,'tickets',12000))
  assert.ok(!apply(t,1,'tickets',12000))
  assert.equal(purse(t),0)
})
test('passes alternate, replayed sends are harmless, directions follow the player',()=>{
  const t=trip()
  assert.ok(!apply(t,1,'pass0',0))
  assert.ok(apply(t,0,'pass0',0))
  assert.ok(!apply(t,0,'pass0',0))
  assert.ok(apply(t,1,'pass1',1000))
  assert.ok(!apply(t,0,'pass0',2000))
  const [x,z]=stops.sand.p
  assert.equal(bearing({x:x-30,z,y:0,yaw:0},stops.sand),'→ 30 м')
  assert.equal(bearing({x:x-30,z,y:0,yaw:Math.PI/2},stops.sand),'↑ 30 м')
})
test('the shared trunk holds both purchases until a player unloads it once',()=>{
  const t=trip()
  assert.equal(apply(t,1,'load3',0),false)
  for(const s of [0,1] as const)apply(t,s,'step0',0)
  assert.ok(apply(t,0,'load1',0))
  assert.ok(t.ride)
  assert.ok(!apply(t,1,'step1',0))
  assert.ok(apply(t,1,'unload1',0))
  assert.ok(!apply(t,0,'unload1',0))
  for(const s of [0,1] as const)apply(t,s,'step1',0)
  for(const s of [0,1] as const)apply(t,s,'step2',0)
  assert.ok(apply(t,1,'load3',0))
  assert.ok(!apply(t,0,'unload1',0))
  assert.ok(apply(t,0,'unload3',0))
  assert.ok(apply(t,0,'step3',0))
  assert.ok(apply(t,1,'step3',0))
})

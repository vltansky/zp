import assert from 'node:assert/strict'
import test from 'node:test'
import {shaderWait} from '../src/shaderWait.ts'
import {loadingMeter} from '../src/telemetry.ts'

test('the wait for shaders is split by what held the first frame',()=>{
  let now=1000
  const held=shaderWait(()=>now)
  assert.deepEqual(held.fields(),{},'nothing to report before the wait')
  held.end(4)
  held.blocked('needed',90)
  now+=3000;held.blocked('other',50)
  now+=8000;held.redraw(12)
  now+=400;held.blocked('other',9)
  now+=600
  const seen={shader_needed_ms:3000,shader_other_ms:8600,shader_draw_ms:400,shader_left:9,shader_redraws:1}
  assert.deepEqual(held.fields(),seen,'a page closed mid-wait counts the open interval')
  held.end(9)
  now+=60000
  assert.deepEqual(held.fields(),seen,'time after the wait is not charged')
})

test('leaving mid-wait reports the holder, and a running game does not repeat it',()=>{
  const events:any[]=[]
  const load=loadingMeter((event,data)=>events.push({event,...data}))
  load.at('city',94)
  load.holding(()=>({shader_other_ms:5}))
  load.leave(9000)
  assert.equal(events[0].shader_other_ms,5)
  load.ready()
  assert.equal('shader_other_ms' in load.status(),false)
  assert.deepEqual(load.held(),{shader_other_ms:5})
})

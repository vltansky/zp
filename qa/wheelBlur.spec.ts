import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blurAmount,spinSpeed} from '../src/wheelBlur.ts'

test('drawn wheel spin is exact in town traffic and capped without a jump above it',()=>{
  for(const v of [0,1,4,6])assert.equal(spinSpeed(v),v)
  let last=0
  for(let v=0;v<40;v+=.05){
    const s=spinSpeed(v)
    assert.ok(s>=last&&s-last<.06,'continuous and rising at '+v)
    assert.equal(spinSpeed(-v),-s)
    last=s
  }
  // A 0.29 m tyre at 60 Hz turns under a fifth of a turn per frame, short
  // of the half-slot step that reads as a wheel running backwards.
  assert.ok(spinSpeed(40)/.29/60<Math.PI/5)
})

test('rim blur fades in from 25 km/h and covers the rim at city speed',()=>{
  assert.equal(blurAmount(25/3.6-.5),0)
  assert.ok(blurAmount(30/3.6)>0&&blurAmount(30/3.6)<.5)
  assert.ok(blurAmount(-50/3.6)>.9)
})

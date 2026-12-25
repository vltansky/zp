import test from 'node:test'
import assert from 'node:assert/strict'
import {ProMotionPacer} from '../src/frameBudget.ts'

// A 120 Hz display. `gpu` is how long the graphics card needs for a frame.
function display(){
  const pacer=new ProMotionPacer(),tick=1000/120
  let now=0,last=0
  return {pacer,run(seconds:number,work:number,gpu=0){
    const end=now+seconds*1000
    let drawn=0
    while(now<end){
      now+=tick
      if(now-last<gpu-.01||pacer.shouldSkip(now,true))continue
      pacer.record(work,now-last)
      last=now;drawn++
    }
    return drawn/seconds
  }}
}

test('one heavy moment does not hold the game at 60 fps for good',()=>{
  const d=display()
  assert.ok(d.run(2,4)>118)
  d.run(1,8)
  assert.equal(d.pacer.locked,true)
  d.run(5,4)
  assert.equal(d.pacer.locked,false)
  assert.ok(d.run(20,4)>118)
})

test('steady heavy script work stays at an even 60 fps',()=>{
  const d=display()
  d.run(2,8)
  assert.ok(Math.abs(d.run(60,7)-60)<1)
  assert.equal(d.pacer.locked,true)
})

test('a slow graphics card is retried less and less often',()=>{
  const d=display()
  d.run(2,4)
  d.run(2,4,15)
  let tries=0,locked=d.pacer.locked
  for(let i=0;i<1800;i++){
    d.run(.1,4,15)
    if(locked&&!d.pacer.locked)tries++
    locked=d.pacer.locked
  }
  assert.ok(tries>=3&&tries<=8,String(tries))
  // Once it recovers, the wait starts over from the short one.
  d.run(80,4);d.run(1,8);d.run(5,4)
  assert.equal(d.pacer.locked,false)
})

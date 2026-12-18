import assert from 'node:assert/strict'
import {test} from 'node:test'
import {driveGaps} from './driveGaps.mjs'

const sample=(ms:number,frame:number,hidden=false,paused=false)=>({ms,frame,hidden,paused})

test('counts strict thresholds on whole rendered intervals including multi-second stalls',()=>{
  const rows=[0,100,201,2201,4202].map((ms,i)=>sample(ms,i))
  rows.splice(4,0,sample(3000,3))
  assert.deepEqual(driveGaps(rows),{
    frames:4,ms:4202,fps:4000/4202,p95:2001,p99:2001,peakMs:2001,
    medianFps:1000/101,over50:4,over100:3,over2000:1,hiddenMs:0,pausedMs:0
  })
})

test('exclude both edges of interruptions and changes between callbacks, even with no frame progress',()=>{
  const rows=[sample(0,0),sample(16,1),sample(3016,1,true),sample(3032,2),
    sample(3050,3,false,true),sample(5050,4),sample(5066,5)]
  const result=driveGaps(rows)
  assert.equal(result.ms,32)
  assert.equal(result.hiddenMs,3016)
  assert.equal(result.pausedMs,2018)
  assert.equal(result.frames,2)
  assert.equal(result.over100,0)
  assert.equal(result.fps,62.5)
})

test('no usable intervals never implies a zero FPS reading',()=>{
  const result=driveGaps([sample(0,1),sample(2500,2,true,true)])
  assert.equal(result.frames,0)
  assert.equal(result.fps,null)
  assert.equal(result.p99,null)
  assert.equal(result.hiddenMs,2500)
  assert.equal(result.pausedMs,0)
})

test('a complete interruption between two renders invalidates that gap only',()=>{
  const result=driveGaps([sample(0,1),{...sample(2300,2),hiddenDuring:true},
    sample(2316,3),{...sample(5816,4),pausedDuring:true},sample(5832,5)])
  assert.equal(result.frames,2)
  assert.equal(result.hiddenMs,2300)
  assert.equal(result.pausedMs,3500)
  assert.equal(result.peakMs,16)
})

test('low-end report keeps stalls, median frame rate and strict 50ms threshold',()=>{
  const rows=[0,16,66,117,2118].map((ms,i)=>sample(ms,i))
  const result=driveGaps(rows)
  assert.equal(result.over50,2)
  assert.equal(result.over2000,1)
  assert.equal(result.medianFps,20)
})

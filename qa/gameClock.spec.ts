import assert from 'node:assert/strict'
import test from 'node:test'
import {gameClock,realSecondsPerGameMinute} from '../src/gameClock.ts'

test('one game minute passes every 20 real seconds, across frames of any length',()=>{
  assert.equal(realSecondsPerGameMinute,20)
  const clock=gameClock()
  let hour=14,changes=0
  for(let i=0;i<60*60;i++){
    const next=clock.tick(1/60,hour)
    if(next!==undefined){hour=next;changes++}
  }
  assert.equal(changes,3)
  assert.equal(Math.round(hour*60),14*60+3)
  assert.equal(gameClock().tick(19.9,14),undefined)
  assert.equal(Math.round(gameClock().tick(60,14)!*60),14*60+3,'a long frame keeps every minute')
})

test('the clock wraps at midnight and snaps to whole minutes',()=>{
  assert.equal(gameClock().tick(20,23+59/60),0)
  assert.equal(Math.round(gameClock().tick(20,8.0041)!*60),481)
})

test('reset drops a partial minute after a manual time choice',()=>{
  const clock=gameClock()
  assert.equal(clock.tick(15,10),undefined)
  clock.reset()
  assert.equal(clock.tick(15,10),undefined)
  assert.equal(Math.round(clock.tick(5,10)!*60),601)
})

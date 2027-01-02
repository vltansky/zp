import assert from 'node:assert/strict'
import {test} from 'node:test'
import {voiceQueue} from '../src/voiceQueue.ts'

const packet=.06,word=.2,hush=.001
// Packets leave the speaker every 60 ms. `delay` says how late each one arrives.
function listen(count:number,delay:(i:number)=>number,peak:(i:number)=>number=()=>word){
  const queue=voiceQueue(),arrivals=Array.from({length:count},(_,i)=>({i,at:i*packet+delay(i)}))
  // A WebSocket keeps the order: one late packet holds everything behind it.
  let last=0
  let played=0
  for(const a of arrivals){
    last=Math.max(last,a.at)
    if(queue.place(last,packet,peak(a.i)))played++
  }
  return {queue,played}
}

test('a stall of 700 ms costs one pause and no words',()=>{
  const {queue,played}=listen(60,i=>i>=20&&i<32?(32-i)*packet:0)
  assert.equal(played,60)
  assert.equal(queue.stats.gaps,1)
  assert.equal(queue.stats.dropped,0)
})

test('an uneven link stops breaking up after the first gaps',()=>{
  const uneven=(i:number)=>i%5===0?.28:0
  const {queue}=listen(200,uneven)
  assert.ok(queue.stats.gaps<=3,'gaps '+queue.stats.gaps)
  assert.ok(queue.cushion<=.45)
})

test('a pause between phrases is not a gap and narrows the cushion again',()=>{
  const queue=voiceQueue()
  queue.place(0,packet,word)
  queue.place(1,packet,word)
  assert.equal(queue.stats.gaps,1)
  const wide=queue.cushion
  queue.place(1.06,packet,hush)
  queue.place(3,packet,word)
  assert.equal(queue.stats.gaps,1)
  assert.ok(queue.cushion<wide)
})

test('a long backlog catches up and never lags more than 1.2 s',()=>{
  const queue=voiceQueue()
  for(let i=0;i<60;i++)queue.place(1,packet,word)
  assert.ok(queue.end-1<=1.3)
  assert.ok(queue.stats.dropped>0)
  let now=1
  for(let i=0;i<400;i++)queue.place(now+=packet,packet,word)
  assert.ok(queue.end-now<.4,'lag '+(queue.end-now))
})

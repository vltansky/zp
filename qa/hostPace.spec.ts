import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hostPace} from '../src/hostPace.ts'

const run=(pace:ReturnType<typeof hostPace>,from:number,to:number,gap:number)=>{
  let now=from
  for(;now<=to;now+=gap)pace.frame(now)
  return now
}

test('a smooth player leads through an odd hitch, a slow or freezing one steps back for a minute',()=>{
  const smooth=hostPace()
  let now=run(smooth,0,10000,33)
  smooth.frame(now+=700)
  assert.ok(smooth.fit(now),'one short hitch keeps the lead')
  const slow=hostPace()
  now=run(slow,0,20000,140)
  assert.ok(!slow.fit(now),'seven pictures a second run the street in slow motion')
  const freezing=hostPace()
  now=run(freezing,0,3000,16)
  for(let i=0;i<4;i++){freezing.frame(now+=600);now=run(freezing,now+16,now+1000,16)}
  assert.ok(!freezing.fit(now))
  now=run(freezing,now,now+61000,16)
  assert.ok(freezing.fit(now),'it may lead again once it is smooth')
})

test('returning to a hidden tab does not count as a freeze',()=>{
  const pace=hostPace()
  pace.frame(0);pace.frame(90000)
  assert.ok(pace.fit(90000))
})

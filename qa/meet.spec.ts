import assert from 'node:assert/strict'
import {test} from 'node:test'
import {meetLink,most,outing,phase,quarter,readMeet} from '../src/discover/meet.ts'
import type {Point} from '../src/types.ts'

const bounds=[-9000,-9000,9000,9000],now=Date.UTC(2026,11,30,12,0)
const read=(url:string)=>readMeet(new URL(url).search,bounds,now)

test('a meeting survives its link, and a broken link is no meeting',()=>{
  const stops:Point[]=[[10.4,-20.6],[-300,4000]],at=now+45*60_000
  const link=meetLink('https://example.com/zp/',{stops,at})
  assert.deepEqual(read(link),{stops:[[10,-21],[-300,4000]],at})
  assert.deepEqual(read(meetLink('https://example.com/zp/',{stops})),{stops:[[10,-21],[-300,4000]]})
  const invited=new URL(meetLink('https://example.com/zp/',{stops},7))
  assert.equal(invited.searchParams.get('city'),'7')
  assert.ok(read(invited.href))
  const full=Array.from({length:most},(_,i)=>[i*100,0] as Point)
  assert.equal(read(meetLink('https://example.com/',{stops:full}))?.stops.length,most)
  for(const bad of ['','meet=','meet=a.b','meet=1','meet=1.2_','meet=99999.0','meet=1.2_3.4_5.6_7.8_9.1_2.3','meet=%3Cb%3E.1'])
    assert.equal(readMeet('?'+bad,bounds,now),undefined,bad)
  for(const at of ['zzzzzz','0','%3Cb%3E'])assert.deepEqual(readMeet('?meet=1.2&at='+at,bounds,now),{stops:[[1,2]]})
})
test('the hour is round, and passes',()=>{
  assert.equal(quarter(now,15),now+15*60_000)
  assert.equal(quarter(now+60_000,15),now+30*60_000)
  assert.deepEqual([undefined,now+3600_000,now,now-3600_000].map(at=>phase(at,now)),['open','ahead','now','over'])
})
test('an outing goes from stop to stop and yields to other plans',()=>{
  const stops:Point[]=[[0,0],[500,0]],map:{goal:Point|undefined}={goal:undefined},walk=outing()
  walk.start(stops,map)
  assert.equal(walk.step(map,400,0),undefined)
  map.goal=undefined
  assert.equal(walk.step(map,5,0),1)
  assert.deepEqual(map.goal,[500,0])
  map.goal=undefined
  assert.equal(walk.step(map,499,0),2)
  assert.equal(map.goal,undefined)
  assert.equal(walk.left,0)
  walk.start(stops,map)
  map.goal=undefined
  assert.equal(walk.step(map,300,0),undefined,'cleared on the way')
  assert.equal(walk.left,0)
  walk.start(stops,map)
  const other:Point=[7,7]
  map.goal=other
  assert.equal(walk.step(map,0,0),undefined)
  assert.equal(map.goal,other)
})

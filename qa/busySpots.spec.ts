import assert from 'node:assert/strict'
import test from 'node:test'
import {busySpots} from '../src/busySpots.ts'

const at=(x:number,z=0,away=false)=>({x,z,drive:true,away})
test('a busy spot needs three players close to each other',()=>{
  assert.deepEqual(busySpots([at(0),at(50),at(4000)]),[])
  const [spot,...more]=busySpots([at(0),at(50),at(100),at(4000)])
  assert.equal(more.length,0)
  assert.deepEqual([spot.x,spot.who.length,spot.nearest.x],[50,3,50])
})
test('the largest company leads, nobody is counted twice and those who stepped away do not count',()=>{
  const spots=busySpots([...[0,10,20].map(x=>at(x)),...[900,910,920,930].map(x=>at(x)),at(5,0,true),at(200)])
  assert.deepEqual(spots.map(s=>s.who.length),[4,3])
  // A chain of players splits instead of becoming one street-long spot.
  const chain=busySpots(Array.from({length:12},(_,i)=>at(i*60)))
  assert.ok(chain.length>1&&chain.every(s=>s.who.length<=5))
  assert.equal(new Set(chain.flatMap(s=>s.who)).size,chain.reduce((n,s)=>n+s.who.length,0))
})

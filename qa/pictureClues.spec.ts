import assert from 'node:assert/strict'
import {test} from 'node:test'
import {pictureClues} from '../src/pictureClues.ts'

const places=[{id:'west',p:[-500,0]},{id:'east',p:[500,0]}]

test('a lost picture tells what appeared in the last ten seconds, without coordinates',()=>{
  const clues=pictureClues(places)
  assert.deepEqual(clues.report(0),{})
  // The first frame sets the starting point: old shaders are not news.
  clues.frame(0,-400,3,0,100)
  assert.deepEqual(clues.report(0),{place:'west',peers_10s:0,programs_10s:0})
  clues.frame(1000,-400,3,2,118)
  clues.frame(8000,300,3,3,120)
  assert.deepEqual(clues.report(9000),{place:'east',peers_10s:3,programs_10s:20,peer_age_s:1})
  assert.deepEqual(clues.report(15000),{place:'east',peers_10s:1,programs_10s:2,peer_age_s:7})
  assert.deepEqual(clues.report(60000),{place:'east',peers_10s:0,programs_10s:0,peer_age_s:52})
})

test('a new session or a restored picture starts the totals again',()=>{
  const clues=pictureClues(places)
  clues.frame(0,0,0,9,100)
  clues.frame(100,0,0,0,10)
  clues.frame(200,0,0,1,12)
  const {peers_10s,programs_10s}=clues.report(300)
  assert.deepEqual([peers_10s,programs_10s],[1,2])
})

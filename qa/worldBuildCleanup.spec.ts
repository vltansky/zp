import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {test} from 'node:test'
import {indexedPayload} from '../indexedPayload.mjs'
import {cityPayload} from './sharedPayload.ts'
import {World} from '../src/geography.ts'

test('baked World.build clears dead one-shot city fields without mutating caller input',()=>{
  const raw=JSON.parse(gunzipSync(Buffer.from(indexedPayload(cityPayload()),'base64')).toString())
  const originalPages=raw.river.pages.length
  const originalCorners=raw.surveyIndex.geometry.corners.length
  assert.ok(originalPages>100&&originalCorners>1000)

  const world=new World(raw)
  assert.equal(world.city.scenery,undefined)
  assert.equal(world.city.signals,undefined)
  assert.equal(world.city.lots,undefined)
  assert.deepEqual(world.city.river?.pages,[])
  assert.deepEqual(world.city.river?.stone,[])
  assert.deepEqual(world.city.river?.levels,raw.river.levels)
  assert.deepEqual(world.city.surveyIndex?.geometry?.corners,[])
  assert.deepEqual(world.city.surveyIndex?.geometry?.doors,[])
  assert.deepEqual(world.city.surveyIndex?.geometry?.parked,[])
  assert.deepEqual(world.city.surveyIndex?.geometry?.gardens,[])

  // Caller input must remain intact for tests or rebuilds.
  assert.equal(raw.river.pages.length,originalPages)
  assert.equal(raw.surveyIndex.geometry.corners.length,originalCorners)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {ambientMix} from '../src/citySound.ts'

const listener={x:0,z:0,yaw:0}
const city=[{type:'fountain',p:[-7,4]},{type:'tree',p:[2,-6]},{type:'bus_stop',p:[3,4]}] as const
const bus={x:5,z:0,speed:11}
test('turning the listener reverses water and tyre direction without changing their gain',()=>{
  const scene=ambientMix(listener,city,[bus],14,false)
  const turned=ambientMix({...listener,yaw:Math.PI},city,[bus],14,false)
  assert.ok(scene.water.pan<0&&scene.road.pan>0&&scene.road.gain>0)
  assert.ok(turned.water.pan>0&&turned.road.pan<0)
  assert.equal(scene.water.gain,turned.water.gain)
  assert.equal(scene.road.gain,turned.road.gain)
  assert.equal(ambientMix(listener,city,[],14,false).road.gain,0)
  assert.equal(ambientMix(listener,city,[{...bus,speed:0}],14,false).road.gain,0)
})

test('daylight bird calls follow trees, quiet in rain, at night and after leaving the source',()=>{
  assert.ok(ambientMix(listener,city,[],14,false).birds.gain>0)
  assert.equal(ambientMix(listener,city,[],1,false).birds.gain,0)
  assert.equal(ambientMix(listener,city,[],14,true).birds.gain,0)
  const far=ambientMix({...listener,z:140},city,[bus],14,false)
  assert.ok(Object.values(far).every(s=>s.gain===0))
})

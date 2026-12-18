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

test('the boulevard water is audible from the walk even across a tile seam',async()=>{
  const {soundSources}=await import('../src/citySound.ts')
  const {World}=await import('../src/geography.ts')
  const {cityPayload}=await import('../cityPayload.mjs')
  const {gunzipSync}=await import('node:zlib')
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const sources=soundSources(w,[])
  for(const x of [383,385,390,403,426]){
    const ear={x,z:5-(x-383)*1.2,yaw:0}
    const mix=ambientMix(ear,sources(ear),[],14,false)
    assert.ok(mix.water.gain>.48&&mix.water.gain<=1,x.toString())
  }
})

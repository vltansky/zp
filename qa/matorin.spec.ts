import assert from 'node:assert/strict'
import test from 'node:test'
import {profiles} from '../src/profiles.ts'

test('all three sections of Sobornyi 153 share the surveyed west wing floor spacing',()=>{
  for(const id of [164367202,164367169]){
    assert.deepEqual(profiles.get(id)?.slice(0,2),profiles.get(164367174)?.slice(0,2))
  }
})

// Photos 2011-2016 (references/sobornyi-153): buff brick end wings, rose centre with the gable.
test('the end wings of 153 share a buff tint and the centre stays rose',()=>{
  assert.equal(profiles.get(164367169)?.[2],profiles.get(164367174)?.[2])
  assert.notEqual(profiles.get(164367202)?.[2],profiles.get(164367174)?.[2])
})

test('the three sections of 153 keep brick facing at every distance',async()=>{
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  for(const id of [164367174,164367202,164367169]){
    assert.ok(buildingStyle({id,type:'apartments',p:[]}).brick)
  }
})

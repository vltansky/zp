import assert from 'node:assert/strict'
import test from 'node:test'
import {profiles} from '../src/profiles.ts'

test('all three sections of Sobornyi 153 share the surveyed west wing floor spacing',()=>{
  for(const id of [164367202,164367169]){
    assert.deepEqual(profiles.get(id),profiles.get(164367174))
  }
})

test('the three sections of 153 keep brick facing at every distance',async()=>{
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  for(const id of [164367174,164367202,164367169]){
    assert.ok(buildingStyle({id,type:'apartments',p:[]}).brick)
  }
})

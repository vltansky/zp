import {test} from 'node:test'
import assert from 'node:assert/strict'
import {eligibleFinishes,tintIds,rimIds} from '../src/tuningEligibility.ts'
import {queries} from './telemetrySql.mjs'

test('customization eligibility follows the shared playtime thresholds',()=>{
  assert.deepEqual(eligibleFinishes(1799,false),[])
  assert.deepEqual(eligibleFinishes(1800,false),['tint-light'])
  assert.deepEqual(eligibleFinishes(3600,false),['tint-light','rim-black','rim-white'])
  assert.deepEqual(eligibleFinishes(5400,false),['tint-light','tint-medium','rim-black','rim-white'])
  assert.deepEqual(eligibleFinishes(7200,false),['tint-light','tint-medium','rim-black','rim-white','rim-bronze'])
  assert.deepEqual(eligibleFinishes(10800,false),['tint-light','tint-medium','tint-dark','rim-black','rim-white','rim-bronze'])
  assert.deepEqual(eligibleFinishes(18000,false),['tint-light','tint-medium','tint-dark','rim-black','rim-white','rim-bronze','rim-gold'])
})

test('VIP cobalt is immediately eligible with an active pass',()=>{
  assert.deepEqual(eligibleFinishes(0,true),['rim-cobalt'])
  assert.equal(eligibleFinishes(18000,false).includes('rim-cobalt'),false)
})

test('telemetry IDs and query preserve each finish conversion step',()=>{
  assert.deepEqual(tintIds,['','tint-light','tint-medium','tint-dark'])
  assert.deepEqual(rimIds,['','rim-black','rim-white','rim-bronze','rim-gold','rim-cobalt'])
  const sql=queries.tuning.sql(24)
  for(const finish of ['tint_light','rim_black','rim_white','tint_medium','rim_bronze','tint_dark','rim_gold','rim_cobalt']){
    for(const action of ['eligible','preview','equip','drive'])assert.match(sql,new RegExp(finish+'_'+action))
  }
  assert.ok(sql.includes('count(DISTINCT if('))
  assert.match(sql,/reward-eligible:tuning/)
})

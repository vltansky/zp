import {test} from 'node:test'
import assert from 'node:assert/strict'
import {eligibleFinishes,tintIds,rimIds,bodyIds} from '../src/tuningEligibility.ts'
import {queries} from './telemetrySql.mjs'

test('customization eligibility follows the shared playtime thresholds',()=>{
  const levels:[number,string[]][]=[
    [1800,['tint-light']],[2700,['body-hood']],[3600,['rim-black','rim-white']],
    [4500,['body-stripes']],[5400,['tint-medium']],[6300,['rim-chrome']],
    [7200,['rim-bronze']],[10800,['tint-dark']],[18000,['rim-gold']]
  ]
  const earned=new Set<string>()
  for(const [seconds,ids] of levels){
    assert.deepEqual(new Set(eligibleFinishes(seconds-1,false)),earned)
    ids.forEach(id=>earned.add(id))
    assert.deepEqual(new Set(eligibleFinishes(seconds,false)),earned)
  }
})

test('both VIP finishes require an active pass',()=>{
  assert.deepEqual(eligibleFinishes(0,true),['rim-cobalt','body-carbon'])
  assert.ok(!eligibleFinishes(18000,false).includes('body-carbon'))
  assert.equal(eligibleFinishes(18000,false).includes('rim-cobalt'),false)
})

test('telemetry IDs and query preserve each finish conversion step',()=>{
  assert.deepEqual(tintIds,['','tint-light','tint-medium','tint-dark'])
  assert.deepEqual(rimIds,['','rim-black','rim-white','rim-bronze','rim-gold','rim-cobalt','rim-chrome'])
  assert.deepEqual(bodyIds,['','body-hood','body-stripes','body-carbon'])
  const sql=queries.tuning.sql(24)
  for(const finish of ['tint_light','rim_black','rim_white','tint_medium','rim_bronze','tint_dark','rim_gold','rim_cobalt','rim_chrome','body_hood','body_stripes','body_carbon']){
    for(const action of ['eligible','preview','equip','drive'])assert.match(sql,new RegExp(finish+'_'+action))
  }
  assert.ok(sql.includes('count(DISTINCT if('))
  assert.match(sql,/reward-eligible:tuning/)
})

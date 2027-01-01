import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {test} from 'node:test'
import {listSweeps,packShards} from './ciShard.mjs'

test('packShards balances heaviest scripts across bounded buckets deterministically',()=>{
  assert.deepEqual(packShards([],6),[])
  const weights=new Map([['a',150],['b',120],['c',80],['d',70],['e',60],['f',50]])
  const shards=packShards(['f','a','e','b','d','c'],3,weights)
  assert.equal(shards.length,3)
  assert.deepEqual(shards.map(s=>s.id),['1','2','3'])
  // Greedy LPT: [a(150)+f(50)=200], [b(120)+e(60)=180], [c(80)+d(70)=150]
  assert.equal(shards[0].names,'a f')
  assert.equal(shards[1].names,'b e')
  assert.equal(shards[2].names,'c d')
  assert.equal(packShards(['a','b'],6,weights).length,2)
})

test('listSweeps returns all non-manual sweep scripts sorted',()=>{
  const sweeps=listSweeps()
  assert.ok(sweeps.includes('roam'))
  assert.ok(sweeps.includes('retailSurvey'))
  assert.ok(sweeps.includes('bond'))
  assert.ok(sweeps.includes('benches'))
  assert.deepEqual(sweeps,[...sweeps].sort())
})

test('ciShard CLI prints valid JSON for --all-sweeps',()=>{
  const raw=execFileSync(process.execPath,['qa/ciShard.mjs','--all-sweeps'],{encoding:'utf8'})
  const parsed=JSON.parse(raw)
  assert.ok(Array.isArray(parsed.sweeps)&&parsed.sweeps.length>=12)
})

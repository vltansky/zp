import assert from 'node:assert/strict'
import {test} from 'node:test'
import {vergeStones} from '../src/vergeStones.ts'

test('keep the grass border up to a branch instead of dropping the entire 2.4m segment',()=>{
  const stones=vergeStones([0,0],[2.4,0],x=>x>.92)
  assert.equal(stones.length,1)
  assert.ok(Math.abs(stones[0][1][0]-.92)<=.12)
  assert.equal(stones[0][0][0],0)
})

test('the access gap remains open and stone lengths are bounded in reverse travel',()=>{
  const stones=vergeStones([4,3],[0,0],x=>x>1&&x<3)
  assert.ok(stones.length>=2)
  for(const [[x,z],[u,v]] of stones){
    assert.ok(Math.hypot(x-u,z-v)<=1.27)
    assert.ok(x>u&&z>v)
    assert.ok(x<=1.1||u>=2.9)
  }
  assert.deepEqual(vergeStones([4,3],[0,0],()=>true),[])
})

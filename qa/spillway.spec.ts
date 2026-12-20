import assert from 'node:assert/strict'
import test from 'node:test'
import {spillwayFlow} from '../src/dniproHesPlan.ts'

test('only the seven lifted gates feed a single continuous wake',()=>{
  let end=0
  for(let bay=1;bay<=47;bay++){
    const interval=spillwayFlow(bay)
    if(bay<25||bay>31){
      assert.equal(interval,undefined)
      continue
    }
    assert.ok(interval)
    assert.equal(interval[0],end)
    assert.ok(interval[1]>end)
    end=interval[1]
  }
  assert.equal(end,1)
})

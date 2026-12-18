import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {needsWalk,edgeDistance} from './surveyEdge.ts'

test('a framed anchor at any map edge still needs a walking view',()=>{
  const bounds=[-4114,-3336,7331,7227]
  const close={inFrame:true,anchorDistance:9.56}
  for(const [x,z] of [[-4105,-2696],[7320,0],[0,-3320],[0,7213]]){
    assert.ok(needsWalk({...close,x,z},bounds))
  }
  assert.ok(edgeDistance([-4105,-2696],bounds)<edgeDistance([-4088,-2689],bounds))
  assert.ok(!needsWalk({...close,x:1,z:4},bounds))
  assert.ok(needsWalk({x:1,z:4,walkOnly:true},bounds))
  assert.ok(needsWalk({...close,x:1,z:4,inFrame:false},bounds))
})

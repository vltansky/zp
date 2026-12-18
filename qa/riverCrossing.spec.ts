import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as plan from '../src/riverMastPlan.ts'

test('the three river silhouette arcs meet the masts and stay in one small batch',()=>{
  assert.equal(typeof plan.riverCrossingPaths,'function')
  const paths=plan.riverCrossingPaths(x=>x*.01)
  assert.equal(paths.length,3)
  for(const [i,path] of paths.entries()){
    const [[x,z],[u,v]]=plan.riverMastSites.map(triple=>triple[i].p)
    assert.deepEqual(path[0],[x,x*.01+plan.mastHeight-1.3,z])
    assert.ok(Math.hypot(path[24][0]-u,path[24][2]-v)<1e-8)
    assert.ok(Math.abs(path[24][1]-(u*.01+plan.mastHeight-1.3))<1e-8)
    const chord=(path[0][1]+path[24][1])/2
    assert.ok(path[12][1]<chord)
  }
  assert.equal(paths.reduce((n,p)=>n+(p.length-1)*12,0),864)
})

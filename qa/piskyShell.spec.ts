import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {shellId,withPiskyShell} from '../src/places/scenery/piskyShellPlan.ts'
import {buildBuildings} from './passageGeometry.mjs'

test('both unfinished sections on Pisky block entry and leave the northern path clear',()=>{
  for(const {world:w} of [packedWorld,surveyWorld]){
    const shells=w.city.buildings.filter(b=>b.id===shellId)
    assert.equal(shells.length,1)
    assert.ok(!w.city.buildings.some(b=>b.id===499204183))
    for(const x of [5312,5324,5336])assert.ok(!w.wall(x,7372,.32))
    assert.equal(withPiskyShell(w.city),w.city)
    assert.ok(w.wall(5388,7378,.35)&&w.wall(5417,7378,.35))
    assert.ok(!w.wall(5402.3,7383,.32))
    const path=w.city.roads.find(r=>r.id===393657321)!
    // The survey centreline grazes the corner of no. 5. Pass it on the
    // south-west side, within the 1.35 m path, with a pedestrian radius.
    const walk=path.p.slice()
    walk.splice(3,0,[5428.7,7367.56])
    for(const [i,[x,z]] of walk.slice(1).entries()){
      const [a,b]=walk[i]
      for(let k=0;k<=50;k++)assert.ok(!w.wall(a+(x-a)*k/50,b+(z-b)*k/50,.35))
    }
    const shell=shells[0]
    assert.equal(shell.p.length,42)
    assert.ok(shell.abandoned)
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([shell],w.height,lod)
      let highest=-Infinity
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++)highest=Math.max(highest,p.getY(i))
        o.geometry.dispose()
      })
      const height=highest-w.height(5417,7378)
      assert.ok(height>25&&height<28,String(height))
    }
  }
})

import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {distance,nearest,World} from '../src/geography.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {collegeVerge,collegeTrees,collegePoint} from '../src/collegeVerge.ts'

test('college grass strips flank the portico without planting on the measured sidewalk or roadway',()=>{
  const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  assert.equal(collegeVerge(...collegePoint(0,8)),false)
  assert.equal(collegeTrees.length,8)
  for(const [x,z] of collegeTrees){
    assert.ok(collegeVerge(x,z))
    const c=w.near(x,z)
    assert.ok(!onPaving(pavement(w,c).walks,x,z))
    for(const e of c.edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+1.25,String(e.r.id))
    assert.ok(!w.wall(x,z,3))
  }
})

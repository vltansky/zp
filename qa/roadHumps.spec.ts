import {RoadContact} from '../src/roadContact.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {humps,roadHumps} from '../src/roadHumps.ts'

test('five period bumps stop short of both gutters and have exactly one drawing owner',()=>{
  const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const all=[...w.cells.values()].flatMap(c=>roadHumps(w,c))
  assert.equal(all.length,5)
  assert.deepEqual(new Set(all.map(b=>b.id)),new Set(humps.map(([id])=>id)))
  for(const {x,z,width,id,angle} of all){
    const {edge,d}=w.street(x,z,false,true)
    assert.ok(edge&&d<.1&&width<=edge.r.w-.6&&width>edge.r.w-1.2,String(id))
    assert.ok(!w.wall(x,z,.5))
    const c=new RoadContact(),u=Math.cos(angle),v=Math.sin(angle)
    const motion={world:w,dt:1/60,model:2,yaw:0,turn:0}
    for(const sign of [-1,1]){
      c.update(edge,true,undefined,x-sign*u,z-sign*v,sign*2*u,sign*2*v,motion)
      assert.ok(c.kick>1)
    }
    c.update(edge,true,undefined,x-v,z+u,2*v,-2*u,motion)
    c.update(edge,true,undefined,x-u-v*width,z-v+u*width,2*u,2*v,motion)
    assert.equal(c.joints,2)
  }
})

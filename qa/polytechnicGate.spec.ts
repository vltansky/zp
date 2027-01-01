import assert from 'node:assert/strict'
import test from 'node:test'
import {campusStairs} from '../src/entrances.ts'
import {nearest} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
const rails=world.campus.fences.filter(r=>r.id.startsWith('campus/w113443172/')&&
  r.p.some(([x,z])=>Math.hypot(x-5517,z-3616)<26))

test('the campus fence leaves all surveyed stair axes open, including all three Polytechnic doors',()=>{
  const steps=world.approaches.filter(a=>campusStairs.has(a.buildingId))
  assert.equal(steps.length,campusStairs.size)
  for(const {x,z,u,v,buildingId} of steps){
    for(const f of world.campus.fences){
      const [a,b]=nearest(x,z,f.p[0],f.p[1])
      const out=(b-z)*u+(x-a)*v
      if(out>0&&out<=22)assert.ok(Math.abs((a-x)*u+(b-z)*v)>=2,buildingId+' blocked by '+f.id)
    }
  }
  const {x,z,u,v}=steps.find(a=>a.buildingId===242350182)!
  for(const door of [-5,0,5])for(let d=1;d<24;d+=.5)
    assert.ok(!world.wall(x+u*door-v*d,z+v*door+u*d,.36))
  assert.equal(rails.length,2)
  for(const f of rails){
    assert.equal(f.fenceType,'metal_bars')
    const [a,b]=nearest(x,z,f.p[0],f.p[1])
    const lateral=Math.abs((a-x)*u+(b-z)*v)
    assert.ok(lateral>=24&&lateral<=24.6)
    assert.ok(world.wall(a,b,.3))
  }
})

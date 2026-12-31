import test from 'node:test'
import assert from 'node:assert/strict'
import {distance,nearest} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'
import {rollingMillGrove} from '../src/places/scenery/rollingMillGrove.ts'
import {parkWalks} from '../src/parkWalks.ts'

const {world}=packedWorld
const grove=[...world.cells.values()].flatMap(cell=>rollingMillGrove(world,cell))

test('the rolling mill tram runs between trees on both sides, including the narrow railway strip',()=>{
  for(const [x,z,heading] of [[4470,-2725,43],[4561,-2817,43],[4640,-2885,53],[4700,-2926,67],[4790,-2963,67],[4878,-2999,54],[4913,-3057,28]]){
    const a=heading*Math.PI/180
    for(const side of [-1,1]){
      const group=grove.filter(t=>Math.hypot(t.x-x,t.z-z)<28&&side*((t.x-x)*Math.cos(a)+(t.z-z)*Math.sin(a))>0)
      assert.ok(group.length>=4,[x,z,side].toString())
    }
  }
})

test('all planted positions have a single cell owner and leave both tram and freight alignments clear',()=>{
  assert.equal(new Set(grove.map(t=>[t.x,t.z].join())).size,grove.length)
  for(const t of grove){
    const {x,z}=t,c=world.near(x,z)
    assert.equal(parkWalks(world,c).filter(f=>x===f.x&&z===f.z).length,1)
    assert.ok(!world.wall(x,z,2)&&!world.wet(x,z))
    for(const e of c.edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>=e.r.w/2+(t.shrub?1.75:3.6))
  }
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {withSingleStoreyServices} from '../src/places/scenery/singleStoreyServices.ts'
import {clockwise} from '../src/storefronts.ts'
import {nearest} from '../src/geography.ts'

test('Yevropeiska 8 has one garage row facing the drive, with walking and driving clearance',()=>{
  const {world}=packedWorld
  const rows=withSingleStoreyServices(world.city).buildings.filter(b=>b.id===-10944286301)
  assert.equal(rows.length,1)
  const [row]=rows
  assert.equal(row.type,'garages')
  assert.equal(clockwise(row.p),row.p)
  assert.deepEqual(row.garageEdges,[0])
  const [[x,z],[a,b]]=row.p
  const [,start,end]=world.city.roads.find(r=>r.id===109442863)!.p
  assert.ok(a>x)
  for(let i=0;i<=24;i++){
    const u=x+(a-x)*i/24,v=z+(b-z)*i/24
    const drive=nearest(u,v,start,end)
    assert.ok(drive[1]-v>6)
    assert.ok(!world.wall(...drive,1.5))
    assert.ok(!world.wall(u,v+1,.4))
    assert.ok(!world.wall(u,v-8,.4))
    if(i>0&&i<24)assert.ok(world.wall(u,v-3,.3))
  }
  assert.ok(!world.wall(7976,7367,1.5))
})

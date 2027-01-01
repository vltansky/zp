import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'

test('the curved cafe at the stop keeps one low roof and a clear door facing Sobornyi',()=>{
  const {world}=packedWorld
  const cafe=world.city.buildings.find(b=>b.id===300601884)!
  assert.equal(buildingStyle(cafe).levels,1)
  assert.ok(!world.wall(4548,3199,1.5))
  assert.ok(world.wall(4541,3220,.3))
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([cafe],()=>0,lod)
    let high=0
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++)high=Math.max(high,p.getY(i))
      o.geometry.dispose()
    })
    assert.ok(high>5&&high<5.5)
    const doors=mesh.userData.doors??[]
    assert.equal(doors.length,lod?0:1)
    if(!lod){
      const [{x,z,nx,nz}]=doors
      assert.ok(nx>.6&&nz<-.6)
      for(let d=.55;d<=5;d+=.2)assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
    }
  }
})

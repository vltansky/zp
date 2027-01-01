import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'

test('Charivna 115 retains its dome and the central entrance facing the street',()=>{
  const {world}=packedWorld
  const centre=world.city.buildings.find(b=>b.id===234448587)!
  assert.equal(buildingStyle(centre).levels,2)
  assert.ok(!world.wall(7409,1408,1.5))
  assert.ok(world.wall(7403,1382,.3))
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([centre],()=>0,lod)
    let high=0
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++)high=Math.max(high,p.getY(i))
      o.geometry.dispose()
    })
    assert.ok(high>9&&high<11.5,String(high))
    const doors=mesh.userData.doors??[]
    assert.equal(doors.length,lod?0:1)
    if(!lod){
      const [{x,z,nx,nz}]=doors
      assert.ok(nx>.15&&nx<.3&&nz>.95&&Math.hypot(x-7403.14,z-1387.095)<.2)
      for(let d=.55;d<=15;d+=.2)assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
    }
  }
})

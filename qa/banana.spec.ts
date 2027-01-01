import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildBuildings} from './passageGeometry.mjs'
import {packedWorld} from './packedWorld.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {visibleFronts} from '../src/storefronts.ts'

test('Sobornyi 109 retains the office shops above a separate low terrace and a clear entrance',()=>{
  const {world}=packedWorld
  const club=world.city.buildings.find(b=>b.id===300601890)!
  const office=world.city.buildings.find(b=>b.id===60905873)!
  assert.equal(buildingStyle(club).levels,1)
  assert.equal(buildingStyle(office).levels,5)
  assert.equal(visibleFronts(office)?.size,2)
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([club],()=>0,lod)
    let high=0
    group.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++)high=Math.max(high,p.getY(i))
      o.geometry.dispose()
    })
    assert.ok(high>5&&high<5.4)
    const doors=group.userData.doors??[]
    assert.equal(doors.length,lod?0:1)
    if(!lod){
      const [{name,x,z,nx,nz}]=doors
      assert.equal(name,'Banana')
      assert.ok(nx>.5&&nz<-.8)
      for(let d=.55;d<=5;d+=.2)assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
    }
  }
})

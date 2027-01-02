import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {inArea} from '../src/geography.ts'
import {buildBuildings} from './passageGeometry.mjs'
import type {Doorway} from '../src/doorways.ts'

const {world}=packedWorld

test('both low Samsona pavilions retain their three walkable entrances',()=>{
  for(const [id,points] of [
    [1116599278,[[8310.08,7253.89],[8298.09,7260.07]]],
    [1116599279,[[8248.24,7248.02]]]
  ] as const){
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.equal(buildingStyle(b).levels,1)
    for(const lod of [0,1,2] as const){
      const group=buildBuildings([b],world.height,lod,world.doors)
      const doors:Doorway[]=group.userData.doors??[]
      assert.equal(doors.length,lod?0:points.length)
      for(const {x,z,nx,nz} of doors){
        assert.ok(points.some(([a,b])=>Math.hypot(x-a,z-b)<.02))
        for(let d=.5;d<=3;d+=.25)assert.ok(!world.wall(x+d*nx,z+d*nz,.32))
      }
      group.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++)assert.ok(p.getY(i)<91)
        o.geometry.dispose()
      })
    }
  }
})

test('the Samsona forecourt leaves the central crossing and driveway open',()=>{
  const lot=world.city.areas.find(a=>a.parking?.id===-195056679)!
  assert.ok(lot.parking!.cars.length)
  for(const [x,z] of lot.parking!.cars){
    assert.ok(inArea(x,z,lot))
    assert.ok(x<8285||x>8298)
    assert.ok(world.near(x,z).parked.some(c=>c.x===x&&c.z===z))
  }
})

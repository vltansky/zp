import {test} from 'node:test'
import assert from 'node:assert/strict'
import {world,buildBuildings} from './passageGeometry.mjs'
import type {Building} from '../src/types.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'

test('the timber church by Malyi market keeps three crosses and a clear south-west entrance',()=>{
  const church=world.city.buildings.find((b:Building)=>b.id===235262443)!
  const roof=roofTop(world,church)
  assert.equal(roofDeck(church,roof),undefined)
  for(const lod of [0,1,2] as const){
    const g=buildBuildings([church],world.height,lod,world.doors)
    const tips=new Set<number>()
    for(const mesh of g.children){
      const p=mesh.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        const y=p.getY(i)
        assert.ok(y<=roof.top)
        if(y>roof.base+11.5)tips.add(Math.round(p.getX(i)))
      }
      mesh.geometry.dispose()
    }
    for(const x of [4107,4113,4118])assert.ok(tips.has(x),[lod,x,...tips].join(','))
    const doors=g.userData.doors??[]
    assert.equal(doors.length,lod?0:1)
    if(!lod){
      const [{x,z,nx,nz}]=doors
      assert.ok(nx<-.7&&nz>.65)
      assert.ok(world.wall(x-nx,z-nz,.2))
      for(let d=.6;d<=3;d+=.25)assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
    }
  }
})

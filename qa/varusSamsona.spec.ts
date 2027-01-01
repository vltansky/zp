import {test} from 'node:test'
import assert from 'node:assert/strict'
import {inArea,inside} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import type {Doorway} from '../src/doorways.ts'

const {world}=packedWorld

test('the Samsona roof sign stands outside the deck above two working shopfronts',()=>{
  const hall=world.city.buildings.find(b=>b.id===195056679)!
  const deck=roofDeck(hall,roofTop(world,hall))!
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([hall],world.height,lod,world.doors)
    const shops:Doorway[]=(group.userData.doors??[]).filter((d:Doorway)=>d.kind==='shop')
    assert.deepEqual(shops.map(d=>d.name).sort(),lod?[]:['ALLO','Varus'])
    for(const {x,z,nx,nz} of shops)for(let d=.5;d<=5;d+=.25)assert.ok(!world.wall(x+d*nx,z+d*nz,.32))
    let letters=0
    group.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++)if(p.getY(i)>deck+1.5){
        assert.ok(p.getZ(i)<7283)
        assert.ok(!inside(p.getX(i),p.getZ(i),hall.p))
        letters++
      }
      o.geometry.dispose()
    })
    assert.ok(letters>100)
  }
})

test('the neighbouring park extends from the shop side to the grove with a walkable approach',()=>{
  const park=world.city.areas.find(a=>a.type==='park'&&inArea(8221,7311,a))!
  for(const [x,z] of [[8246,7288],[8221,7311],[8243,7364]]){
    assert.ok(inArea(x,z,park))
    assert.ok(!world.wall(x,z,.32))
  }
})

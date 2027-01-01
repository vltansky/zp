import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'

test('standalone flower rows preserve their footprint and render one floor at every distance',()=>{
  const {world,city}=packedWorld
  const surveyed=new Set([402132689,420164323,387320198,1162062571,420159663])
  const rows=city.buildings.filter(b=>b.shop==='florist')
  assert.deepEqual(new Set(rows.map(b=>b.id)),surveyed)
  for(const original of rows){
    const row=world.city.buildings.find(b=>b.id===original.id)!
    assert.deepEqual(row.p,original.p)
    if(row.id!==420159663){
      assert.equal(buildingStyle(row).levels,1)
      assert.equal(buildingStyle(row).domesticBalconies,false)
    }
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([row],()=>0,lod)
      let high=0
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++)high=Math.max(high,p.getY(i))
        o.geometry.dispose()
      })
      assert.ok(high>2.5&&high<5.5, row.id+' at '+lod+': '+high)
    }
  }
  assert.ok(world.wall(-5191,3695,.3))
  for(const [x,z] of [[-5138,3711],[-5196,3734],[-5147,3726],[-5163,3691],[-5190,3702]])
    assert.ok(!world.wall(x,z,.45))
})

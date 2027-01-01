import assert from 'node:assert/strict'
import test from 'node:test'
import {world,buildBuildings} from './passageGeometry.mjs'
import {roofTop} from '../src/roofTops.ts'

test('the south hall keeps both rows of roof patches inside the walkable roof at all distances',()=>{
  const hall=world.city.buildings.find(b=>b.id===475603950)!
  const {eaves}=roofTop(world,hall)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([hall],world.height,lod)
    const rows=[0,0]
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++){
        if(Math.abs(p.getY(i)-eaves)>.001)continue
        const x=p.getX(i)-1026.09,z=p.getZ(i)+2884.24
        const d=(x*137.21+z*214.27)/Math.hypot(137.21,214.27)
        assert.ok(d>12&&d<39)
        rows[Number(d>25)]++
      }
      o.geometry.dispose()
    })
    assert.deepEqual(rows,[48,48])
  }
})

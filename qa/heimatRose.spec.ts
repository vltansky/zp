import assert from 'node:assert/strict'
import test from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {roofDeck,roofTop} from '../src/roofTops.ts'

test('Shkilna 27 has a clear northwest approach below the raised central portal',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const hall=world.city.buildings.find(b=>b.id===353918991)!
    const roof=roofTop(world,hall)
    assert.equal(roofDeck(hall,roof),undefined)
    assert.equal(hall.type,'synagogue')
    for(const lod of [0,1,2] as const){
      const group=buildBuildings([hall],world.height,lod)
      const doors=group.userData.doors??[]
      assert.equal(doors.length,lod?0:1)
      if(!lod){
        const [{x,z,nx,nz,y}]=doors
        assert.ok(Math.hypot(x-4300.42,z-3420.41)<.1&&nx<-.6&&nz<-.7)
        assert.ok(Math.abs(y-world.ground(x+nx*.65,z+nz*.65))<.02)
        for(let d=.4;d<=16;d+=.2)assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
      }
      let top=-Infinity
      group.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++)top=Math.max(top,p.getY(i))
        o.geometry.dispose()
      })
      assert.ok(Math.abs(top-roof.eaves)<.01)
    }
  }
})

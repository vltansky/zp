import assert from 'node:assert/strict'
import test from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import type {Point} from '../src/types.ts'

test('ZNU fifth block has a walkable stair between four columns on Sobornyi',()=>{
  const {world}=packedWorld
  const b=world.city.buildings.find(b=>b.id===60905932)!
  const at=(u:number,d:number):Point=>[4982.665+.618*u-.786*d,3641.471+.786*u+.618*d]
  for(const u of [-5.61,-1.87,1.87,5.61])assert.ok(world.wall(...at(u,1.95),.32))
  for(let d=.6;d<6;d+=.1)assert.ok(!world.wall(...at(0,d),.32),'blocked at '+d)
  assert.ok(Math.abs(world.ground(...at(0,1))-world.height(...at(0,5.08))-1.05)<.04)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([b],world.height,lod)
    if(!lod){
      const [x,z]=at(0,.2)
      assert.equal(mesh.userData.doors.filter((p:{x:number;z:number})=>Math.hypot(p.x-x,p.z-z)<.1).length,1)
    }
    mesh.traverse(o=>{
      if('geometry' in o)o.geometry.dispose()
    })
  }
})

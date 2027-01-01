import assert from 'node:assert/strict'
import test from 'node:test'
import {institutions} from '../src/institutionPlan.ts'
import {roofTop} from '../src/roofTops.ts'
import {world,buildBuildings} from './passageGeometry.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

for(const [id,x,z,gx,gz] of [[112565559,6056.86,8708.46,6075.83,8751.74],[214150917,4625.72,6723.29,4624.22,6743.69]]){
  test('southern approach and gate at '+id,()=>{
    for(const {world:w} of [surveyWorld,packedWorld]){
      const b=w.city.buildings.find(b=>b.id===id)!
      const site=institutions.get(b)
      assert.ok(site?.main&&site.front)
      assert.ok(Math.hypot(site.front.door[0]-x,site.front.door[1]-z)<.1)
      assert.ok(w.campus.walks.some(p=>Math.hypot(p.b[0]-gx,p.b[1]-gz)<.2))
      assert.ok(w.wall(x,z,.32))
      const l=Math.hypot(gx-x,gz-z)
      for(let s=.45;s<l+7;s+=.25){
        const u=x+s*(gx-x)/l,v=z+s*(gz-z)/l
        assert.ok(!w.wall(u,v,.32,w.height(u,v)+1.7,true),'blocked at '+s)
      }
    }
  })
  test('matching door and roof at '+id,()=>{
    const b=world.city.buildings.find(b=>b.id===id)!
    const roof=roofTop(world,b)
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],world.height,lod)
      let peak=-Infinity
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let k=0;k<p.count;k++)peak=Math.max(peak,p.getY(k))
        o.geometry.dispose()
      })
      if(!lod){
        const [d]=mesh.userData.doors
        assert.ok(d&&d.nz>.9&&Math.hypot(d.x-x,d.z-z)<.3)
      }
      assert.ok(Math.abs(peak-roof.eaves)<.03,[lod,peak,roof.eaves].join(','))
    }
  })
}

import assert from 'node:assert/strict'
import test from 'node:test'
import {world,buildBuildings} from './passageGeometry.mjs'
import {roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'

test('Kichkas workshop has two glazing bands on the long street wall at every detail level',()=>{
  const id=311086271
  const b=world.city.buildings.find(b=>b.id===id)!
  assert.equal(b.height,8.2)
  assert.deepEqual(packedWorld.world.city.buildings.find(b=>b.id===id)!.p,b.p)
  const [x,z]=b.p[3],[u,v]=b.p[2],w=Math.hypot(u-x,v-z)
  const roof=roofTop(world,b)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([b],world.height,lod)
    const bays=[new Set<number>(),new Set<number>()]
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let k=0;k<p.count;k++){
        const dx=p.getX(k)-x,dz=p.getZ(k)-z,d=((u-x)*dz-(v-z)*dx)/w
        if(d<.04||d>.13)continue
        const along=((u-x)*dx+(v-z)*dz)/w
        for(const [i,h] of [6.05,3.25].entries())
          if(Math.abs(roof.eaves-p.getY(k)-h)<.03)bays[i].add(Math.floor(9*along/w))
      }
      o.geometry.dispose()
    })
    assert.deepEqual(bays.map(row=>row.size),[9,9])
  }
})

import assert from 'node:assert/strict'
import {test} from 'node:test'
import {world,player,buildBuildings} from './passageGeometry.mjs'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {inArea,distance,nearest} from '../src/geography.ts'
import {serviceLyceum} from '../src/places/scenery/serviceLyceumPlan.ts'
import type {Doorway} from '../src/doorways.ts'

test('the service lyceum keeps its side doors and opens onto the Kosmichna approach',()=>{
  const b=world.city.buildings.find(b=>b.id===serviceLyceum)!
  const roof=roofTop(world,b)
  assert.equal(roof.style.levels,2)
  assert.equal(roofDeck(b,roof),roof.eaves)
  const walk=world.city.areas.find(a=>a.id===-serviceLyceum)!
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([b],world.height,lod,world.doors)
    const corners=new Set<number>()
    let peak=-Infinity
    for(const mesh of group.children){
      if(!mesh.isMesh)continue
      const p=mesh.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        peak=Math.max(peak,p.getY(i))
        if(mesh.material.name!=='plain'||Math.abs(p.getY(i)-roof.eaves)>.001)continue
        for(const [k,[x,z]] of b.p.entries())if(Math.hypot(p.getX(i)-x,p.getZ(i)-z)<.002)corners.add(k)
      }
    }
    assert.equal(corners.size,b.p.length)
    // The existing yard entrance crown projects 74 cm above the landing surface.
    assert.ok(Math.abs(peak-roof.eaves-.74)<.001)
    assert.ok(peak<roof.top)
    if(lod)continue
    const doors:Doorway[]=group.userData.doors
    assert.equal(doors.filter(d=>!d.name).length,7)
    const d=doors.find(d=>d.name===b.name)!
    assert.ok(d.nz>.95&&d.nx<0)
    for(let r=.5;r<=40.25;r+=.25){
      const x=d.x+d.nx*r,z=d.z+d.nz*r
      assert.ok(inArea(x,z,walk))
      assert.ok(player.free(x,z,false),String(r))
      const edges=world.near(x,z).edges
      const hits=edges.filter(e=>distance([x,z],nearest(x,z,e.a,e.b))<=e.r.w/2)
      assert.ok(hits.every(e=>e.r.type==='footway'&&e.r.id===476045712))
      if(r===40.25)assert.ok(hits.length>0)
    }
  }
})

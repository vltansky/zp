import assert from 'node:assert/strict'
import test from 'node:test'
import {inside} from '../src/planar.ts'
import {palace,withZtr} from '../src/places/scenery/ztrPlan.ts'
import {cafe,withAleksandr} from '../src/places/scenery/aleksandrPlan.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {nearStem} from '../src/stemClearance.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings,world as survey} from './passageGeometry.mjs'

for(const [name,w] of [['packed',packedWorld.world],['survey',survey]] as const){
  test(name+' ZTR retains a paved entrance clear of the spruce row',()=>{
    const city=w.city
    assert.equal(withZtr(city),city)
    assert.equal(withAleksandr(city),city)
    const court=city.areas.filter(a=>a.id===-palace)
    assert.equal(court.length,1)
    const stems=city.trees?.rows?.find(row=>row.id===-palace)?.stems
    if(city.trees){
      assert.equal(stems?.length,3)
      for(const [x,z] of stems!)assert.ok(!inside(x,z,court[0].p))
    }
  })
  for(const id of [palace,cafe])test(name+' venue '+id+' has the observed levels, aspect and clear approach',()=>{
    const ztr=id===palace,b=w.city.buildings.find(b=>b.id===id)!
    const roof=roofTop(w,b)
    assert.equal(roofDeck(b,roof),undefined)
    assert.equal(roof.style.levels,ztr?3:1)
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],w.height,lod)
      let peak=-Infinity,panes=0
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        if(o.material.name==='glass')panes+=p.count/4
        for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
        o.geometry.dispose()
      })
      assert.ok(peak<=roof.top+.001)
      assert.ok(peak>roof.base+(ztr?19.9:3.8))
      assert.equal(panes,lod===2?0:ztr?46:5)
      const entries=mesh.userData.doors??[]
      assert.equal(entries.length,lod?0:ztr?5:1)
      for(const {x,z,nx,nz} of entries){
        assert.ok(ztr?nx>.25&&nz>.96:nx<-.53&&nz>.82)
        assert.ok(w.wall(x-nx,z-nz,.3))
        for(let d=.5;d<=(ztr?44:5);d+=.25){
          const u=x+nx*d,v=z+nz*d
          assert.ok(inside(u,v,w.city.areas.find(a=>a.id===-id)!.p))
          assert.ok(!w.wall(u,v,.32),String([x,z,d]))
          assert.ok(!nearStem(w,u,v,.6))
        }
      }
    }
  })
}

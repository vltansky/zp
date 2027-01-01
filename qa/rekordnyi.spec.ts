import assert from 'node:assert/strict'
import test from 'node:test'
import {distSegSq,inside} from '../src/planar.ts'
import {nearStem} from '../src/stemClearance.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {rekordnyi,withRekordnyi} from '../src/places/scenery/rekordnyi.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings,world as survey} from './passageGeometry.mjs'

const {world}=packedWorld
for(const [source,w] of [['packed',world],['survey',survey]] as const){
  test('Rekordnyi retains the recessed corner and a clear public sidewalk in '+source,()=>{
    const city=w.city
    const hall=city.buildings.filter(b=>b.id===rekordnyi)
    assert.equal(hall.length,1)
    const b=hall[0]
    assert.equal(b.p.length,9)
    assert.equal(roofTop(w,b).style.levels,2)
    assert.equal(withRekordnyi(city),city)
    assert.ok(!city.items.some(i=>[13437164861,13437164862,13437164863].includes(i.node!)))
    const roads=city.roads.filter(r=>r.p.some(([x,z])=>Math.hypot(x+105,z+1362)<150))
    assert.ok(roads.some(r=>r.id===1436222637))
    for(const r of roads)for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],end=r.p[i]
      for(const [x,z] of b.p)assert.ok(distSegSq(x,z,a,end)>(r.w/2+.45)**2,String(r.id))
    }
    for(let x=-121;x<-89;x+=.5)for(let z=-1378;z<-1345;z+=.5){
      if(!inside(x,z,b.p))continue
      assert.ok(!nearStem(w,x,z,.47),String([x,z]))
      assert.ok(w.wall(x,z,.32))
    }
  })
}

test('both doors open toward Metalurhiv and every LOD keeps the same roof sign',()=>{
  const hall=world.city.buildings.find(b=>b.id===rekordnyi)!
  const apron=world.city.areas.find(a=>a.id===-rekordnyi)!
  const roof=roofTop(world,hall)
  assert.equal(roofDeck(hall,roof),undefined)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([hall],world.height,lod)
    let peak=-Infinity,panes=0
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      if(o.material.name==='glass')panes+=p.count/4
      for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
      o.geometry.dispose()
    })
    // Three panes per bay, six bays on each of two levels.
    assert.equal(panes,lod===2?0:36)
    assert.ok(peak>roof.eaves+.9&&peak<=roof.top+.001)
    const doors=mesh.userData.doors??[]
    assert.equal(doors.length,lod?0:2)
    for(const {x,z,nx,nz} of doors){
      assert.ok(nx>.28&&nz>.58)
      assert.ok(world.wall(x-nx,z-nz,.32))
      for(let d=.5;d<=4;d+=.25){
        const u=x+d*nx,v=z+d*nz
        assert.ok(inside(u,v,apron.p))
        assert.ok(!nearStem(world,u,v,.65))
        assert.ok(!world.wall(u,v,.32))
      }
    }
  }
})

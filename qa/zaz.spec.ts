import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,nearest,inArea} from '../src/geography.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {hall,office} from '../src/places/scenery/zazPlan.ts'

const {world}=packedWorld

test('ZAZ has one high industrial hall and three office floors, with both roofs aligned at every distance',()=>{
  for(const [id,levels] of [[hall,1],[office,3]]){
    const b=world.city.buildings.find(b=>b.id===id)!
    const roof=roofTop(world,b)
    assert.equal(roof.style.levels,levels)
    assert.equal(roofDeck(b,roof),roof.eaves)
    for(const lod of [0,1,2] as const){
      const group=buildBuildings([b],world.height,lod)
      let peak=-Infinity
      group.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
        o.geometry.dispose()
      })
      assert.ok(Math.abs(peak-roof.eaves)<.01,String(peak))
    }
  }
})

test('the ZAZ tree row clears the tram, carriageway and pedestrian strip',()=>{
  const row=world.city.trees!.rows!.find(r=>r.id===-hall)!
  const walk=world.city.areas.find(a=>a.id===-hall)!
  assert.equal(row.stems.length,10)
  for(const [x,z] of row.stems){
    assert.ok(!inArea(x,z,walk))
    assert.ok(world.near(x,z).edges.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+2))
  }
  const [[x,z],[a,c],,[u,v]]=walk.p
  for(let i=1;i<112;i++)for(const t of [.25,.5,.75]){
    const px=x+(a-x)*i/112+(u-x)*t,pz=z+(c-z)*i/112+(v-z)*t
    assert.ok(!world.wall(px,pz,.32),String([px,pz]))
  }
})

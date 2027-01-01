import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea,distSegSq} from '../src/planar.ts'
import {booths,withRetailKiosks} from '../src/places/scenery/retailKiosks.ts'
import {roofTop} from '../src/roofTops.ts'
import {nearStem} from '../src/stemClearance.ts'
import {shopfronts} from '../src/storefronts.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'

// August 2016 way ids. The last kiosk is mapped by node 3869400760.
const confirmed=[155004980,338852280,357792376,363299138,363299255,378211363,378838164,383628269,
  386800950,386800952,387320237,387320353,387911896,420051257,871571761]
const signed=[155004980,363299138,420051257]
for(const [name,{world:w}] of [['survey',surveyWorld],['packed',packedWorld]] as const){
  test('the verified kiosk outlines have one storey and retain clear counters in '+name,()=>{
    const {city}=w
    assert.deepEqual(booths.map(o=>o.id),confirmed)
    assert.equal(withRetailKiosks(city),city)
    assert.equal(city.buildings.filter(b=>confirmed.includes(b.id)).length,confirmed.length)
    for(const {id,front} of booths){
      const b=city.buildings.find(b=>b.id===id)!
      assert.equal(b.shop,'kiosk')
      assert.equal(roofTop(w,b).style.levels,1)
      const [x,z]=b.p[front],[a,c]=b.p[(front+3)%4]
      const length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length
      for(let d=.25;d<length;d+=.5){
        const X=x+u*d,Z=z+v*d
        assert.ok(w.wall(X+v*.18,Z-u*.18,.32),String(id))
        assert.ok(!w.wall(X-v*.6,Z+u*.6,.32),String(id))
        assert.ok(!nearStem(w,X-v*.6,Z+u*.6,.6),String(id))
      }
      assert.equal([...shopfronts.get(b)?.values()??[]].flat().length,signed.includes(id)?1:0)
    }
    const pad=city.areas.find(a=>a.id===-420051257)!
    const road=city.roads.find(r=>r.id===56250358)!
    assert.ok(inArea(-6889.62,-3643.62,pad))
    assert.ok(inArea(-6886.89,-3633.25,pad))
    for(const [x,z] of pad.p)for(let i=1;i<road.p.length;i++)
      assert.ok(distSegSq(x,z,road.p[i-1],road.p[i])>(road.w/2+.4)**2)
  })
}

test('the three existing shops retain working doors and low roofs at all detail levels',()=>{
  const {world:w}=packedWorld
  for(const id of confirmed){
    const b=w.city.buildings.find(b=>b.id===id)!,roof=roofTop(w,b)
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],w.height,lod)
      let peak=-Infinity
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let k=0;k<p.count;k++)peak=Math.max(peak,p.getY(k))
        o.geometry.dispose()
      })
      assert.ok(Math.abs(peak-roof.eaves)<.02,String(id))
      const doors=mesh.userData.doors??[]
      assert.equal(doors.length,!lod&&signed.includes(id)?1:0,String(id))
      for(const {x,z,nx,nz,name} of doors){
        if(id===420051257)assert.equal(name,'Морозиво')
        assert.ok(!w.wall(x+nx,z+nz,.32))
        assert.ok(w.wall(x-nx,z-nz,.32))
      }
    }
  }
})

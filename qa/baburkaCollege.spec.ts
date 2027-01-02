import assert from 'node:assert/strict'
import test from 'node:test'
import {footprint} from '../src/massing.ts'
import {institutions} from '../src/institutionPlan.ts'
import {college,collegeLink,southClassrooms,westClassrooms,withBaburkaCollege} from '../src/places/scenery/baburkaCollege.ts'
import {roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'

for(const [source,w] of [['survey',surveyWorld.world],['packed',packedWorld.world]] as const){
  test(source+' Baburka vocational centre keeps the low connector, wings and service entrance',()=>{
    const parts=[college,westClassrooms,collegeLink,southClassrooms].map(id=>w.city.buildings.find(b=>b.id===id)!)
    assert.equal(withBaburkaCollege(w.city),w.city)
    assert.deepEqual(parts.map(b=>roofTop(w,b).style.levels),[2,3,1,3])
    assert.ok(Math.abs(parts.reduce((a,b)=>a+footprint(b).area,0)-1804.5)<.25)
    const front=institutions.get(parts[0])!.front!
    assert.deepEqual(front.door,[-5730.49,4065.575])
    for(let step=2;step<=6;step+=.25){
      assert.ok(!w.wall(front.door[0]+step*front.normal[0],front.door[1]+step*front.normal[1],.32))
    }
    const road=w.city.roads.find(r=>r.id===410337351)!
    for(const [i,[x,z]] of road.p.slice(1).entries()){
      const [a,b]=road.p[i]
      for(let k=0;k<=50;k++)assert.ok(!w.wall(a+(x-a)*k/50,b+(z-b)*k/50,1))
    }
    for(const [x,z] of [[-5730,4069],[-5738,4074],[-5712,4093],[-5706,4104]])assert.ok(w.wall(x,z,.32))
    assert.ok(!w.wall(-5740,4102,.32))
    for(const b of parts)for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],w.height,lod)
      const roof=roofTop(w,b)
      let peak=-Infinity,eaves=0
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let j=0;j<p.count;j++){
          peak=Math.max(peak,p.getY(j))
          if(Math.abs(p.getY(j)-roof.eaves)<.002)eaves++
        }
        o.geometry.dispose()
      })
      assert.ok(eaves>=3,'missing roof at the surveyed level for '+b.id)
      assert.ok(peak<=roof.top,'roof equipment exceeds clearance for '+b.id)
    }
  })
}

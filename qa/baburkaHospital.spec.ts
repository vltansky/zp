import assert from 'node:assert/strict'
import test from 'node:test'
import {footprint} from '../src/massing.ts'
import {hospital5,southAnnex,westWing,withBaburkaHospital} from '../src/places/scenery/baburkaHospital.ts'
import {roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings,world} from './passageGeometry.mjs'

for(const [source,w] of [['survey',world],['packed',packedWorld.world]] as const){
  test(source+' fifth children’s hospital keeps its open court and three different volumes',()=>{
    assert.equal(withBaburkaHospital(w.city),w.city)
    const parts=[hospital5,southAnnex,westWing,-westWing].map(id=>w.city.buildings.find(b=>b.id===id)!)
    const roofs=parts.map(b=>roofTop(w,b))
    assert.deepEqual(roofs.map(r=>r.style.levels),[5,1,2,2])
    assert.ok(Math.abs(roofs[2].eaves-roofs[3].eaves)<.001)
    // The 2016 courtyard removes 981 m² from the solid outer footprint.
    assert.ok(Math.abs(parts.reduce((sum,b)=>sum+footprint(b).area,0)-8679.37)<.1)
    assert.ok(!w.wall(-5709,3178,.32)) // courtyard
    assert.ok(!w.wall(-5730,3276,1.05)) // south approach
    for(const [x,z] of [[-5728,3271],[-5715,3271],[-5750,3188],[-5710,3210],[-5710,3149],[-5677,3175]])
      assert.ok(w.wall(x,z,.32))
    for(const lod of [0,1,2] as const){
      for(const [i,b] of parts.entries()){
        const mesh=buildBuildings([b],w.height,lod)
        let peak=-Infinity
        mesh.traverse(o=>{
          if(!('geometry' in o))return
          const p=o.geometry.getAttribute('position')
          for(let j=0;j<p.count;j++)peak=Math.max(peak,p.getY(j))
          o.geometry.dispose()
        })
        assert.ok(Math.abs(peak-roofs[i].eaves)<.002,`roof of ${b.id} at LOD ${lod}`)
      }
    }
  })
}

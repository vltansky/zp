import assert from 'node:assert/strict'
import test from 'node:test'
import {roofTop} from '../src/roofTops.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

for(const {world:w} of [surveyWorld,packedWorld]){
  test('the yards at schools 103 and 110 keep clear approaches and solid walls',()=>{
    assert.ok(!w.city.buildings.some(b=>b.id===917203993))
    for(const [x,z] of [[5805,7983],[5993,8723]])assert.ok(w.wall(x,z,.32))
    for(const [x,z] of [[5791,7981],[5823,7990],[5804,8013],[5802,7951],[5996,8736],[6008,8731]])
      assert.ok(!w.wall(x,z,.32),x+','+z)
  })
}

test('the blue ridge and low school annex keep their heights at all three distances',()=>{
  const {world:w}=packedWorld
  for(const [id,levels] of [[476610909,4],[112565560,1]]){
    const b=w.city.buildings.find(b=>b.id===id)!
    const roof=roofTop(w,b)
    assert.equal(roof.style.levels,levels)
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],w.height,lod)
      let peak=-Infinity
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let k=0;k<p.count;k++)peak=Math.max(peak,p.getY(k))
        o.geometry.dispose()
      })
      assert.ok(Math.abs(peak-roof.eaves)<.03,id+' at '+lod)
    }
  }
})

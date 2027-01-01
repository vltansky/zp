import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea} from '../src/planar.ts'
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

test('Pisky school roofs and the Amstor-side canopy keep their heights at all three distances',()=>{
  const {world:w}=packedWorld
  for(const [id,levels] of [[476610909,4],[112565560,1],[113418389,1]]){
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

test('the lane under the canopy by Amstor stays open beside its support',()=>{
  const {world:w}=packedWorld
  const b=w.city.buildings.find(b=>b.id===113418389)!
  assert.equal(b.levels,1)
  const apron=w.city.areas.find(a=>a.id===-b.id)!
  for(const [x,z] of [[5253.12,8465.43],[5238,8461],[5244,8469]]){
    assert.ok(inArea(x,z,apron))
    assert.ok(!w.wall(x,z,.95))
  }
  const {x,z,u,v}=w.approaches.find(a=>a.buildingId===b.id)!
  const blocked=(s:number,d:number,r=.32)=>w.wall(x+s*u-v*d,z+s*v+u*d,r)
  assert.ok(blocked(0,-.5))
  assert.ok(blocked(-10.9,4.7))
  for(let s=-13;s<=9;s+=.2)assert.ok(!blocked(s,2.6,.95),String(s))
})

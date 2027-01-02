import assert from 'node:assert/strict'
import test from 'node:test'
import {inside} from '../src/planar.ts'
import {withMetaBank,office,wing} from '../src/places/scenery/metaBank.ts'
import {roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {surveyWorld} from './surveyWorld.ts'

for(const {world:w} of [surveyWorld,packedWorld]){
  test('Metalurhiv 30 has two two-storey wings and a walkable path to the corner door',()=>{
    assert.equal(withMetaBank(w.city),w.city)
    const bank=w.city.buildings.find(b=>b.id===office)!,short=w.city.buildings.find(b=>b.id===wing)!
    for(const b of [bank,short])assert.equal(roofTop(w,b).style.levels,2)
    assert.deepEqual(bank.p[3],short.p[2])
    const apron=w.city.areas.find(a=>a.id===-office)!
    for(let d=.5;d<17;d+=.2){
      const x=-749.35+d*.774,z=-580.37+d*.633
      assert.ok(inside(x,z,apron.p))
      assert.ok(!w.wall(x,z,.32,undefined,true))
      assert.ok(!w.wall(x,z,1,undefined,true)||d<1.1)
    }
    assert.ok(w.wall(-749.35,-580.37,.32,undefined,true))
  })
}

test('the eight roof letters face the avenue at every detail level',()=>{
  const {world:w}=packedWorld,bank=w.city.buildings.find(b=>b.id===office)!
  const {eaves}=roofTop(w,bank)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([bank],w.height,lod)
    let letters=0
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position'),uv=o.geometry.getAttribute('uv')
      for(let i=0;uv&&i+3<p.count;i+=4){
        if(p.getY(i)<=eaves||Math.abs(uv.getX(i+1)-uv.getX(i)-.0605)>.0001)continue
        assert.ok(p.getX(i+1)>p.getX(i)&&p.getZ(i+1)<p.getZ(i))
        letters++
      }
    })
    assert.equal(letters,8)
  }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {Player} from '../src/motion.ts'
import {hall} from '../src/places/entrances/peremohy24.ts'
import {roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {surveyWorld} from './surveyWorld.ts'

for(const [variant,{world:w}] of [['packed',packedWorld],['survey',surveyWorld]] as const){
  test('Peremohy 24 has four solid columns and an open approach from the avenue in '+variant,()=>{
    const b=w.city.buildings.find(b=>b.id===hall)!
    assert.equal(roofTop(w,b).style.levels,3)
    const a=w.approaches.find(a=>a.buildingId===hall)!
    assert.equal(a.solids.length,4)
    assert.ok(a.x>-357&&a.x<-355&&a.z>274&&a.z<275)
    const p=new Player(w)
    const at=(s:number,d:number):[number,number]=>[a.x+a.u*s-a.v*d,a.z+a.v*s+a.u*d]
    for(const [s,d] of a.solids)assert.ok(!p.free(...at(s,d)))
    for(const s of [-3.4,0,3.4])for(let d=13;d>.4;d-=.05){
      assert.ok(p.free(...at(s,d)),String([s,d]))
      assert.ok(Math.abs(w.ground(...at(s,d))-w.ground(...at(s,d+.05)))<.2)
    }
    assert.ok(!p.free(...at(0,-.2)))
    if(variant==='survey')return
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],w.height,lod),found=new Set<number>()
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const pos=o.geometry.getAttribute('position')
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i)-a.x,z=pos.getZ(i)-a.z
          if(Math.abs(pos.getY(i)-a.floor-8.02)>.01)continue
          for(const [s,d] of a.solids)if(Math.abs(Math.hypot(x*a.u+z*a.v-s,z*a.u-x*a.v-d)-.51)<.01)found.add(s)
        }
      })
      assert.equal(found.size,4)
    }
  })
}

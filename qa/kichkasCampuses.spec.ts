import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {institutions} from '../src/institutionPlan.ts'
import {roofTop} from '../src/roofTops.ts'
import {withKichkasCampuses} from '../src/places/scenery/kichkasCampuses.ts'

for(const [source,{world:w}] of Object.entries({packedWorld,surveyWorld})){
  test(source+' retains both Barvinok wings and a clear courtyard',()=>{
    const schools=w.city.buildings.filter(b=>b.id===311086237||b.id===93000021522)
    assert.deepEqual(schools.map(b=>b.id),[311086237])
    assert.deepEqual(schools[0].p,w.city.campuses!.find(c=>c.id==='w311086237')!.p)
    assert.ok(w.wall(3341,-5215,.32)&&w.wall(3348,-5196,.32))
    assert.ok(!w.wall(3330,-5205,.32))
    assert.equal(withKichkasCampuses(w.city),w.city)
  })
  test(source+' resolves two-storey Kichkas institutions and leaves the hospital entrance on its main block',()=>{
    for(const [id,kind] of [[311086237,'school'],[82513303,'school'],[311086252,'kindergarten'],[1414927945,'hospital'],[311086226,'hospital']] as const){
      const b=w.city.buildings.find(b=>b.id===id)!
      if(id!==311086226)assert.equal(roofTop(w,b).style.levels,2,String(id))
      const info=institutions.get(b)!
      assert.equal(info.kind,kind)
      assert.equal(info.main,id!==1414927945)
      if(!info.main)continue
      const {door:[x,z],normal:[nx,nz]}=info.front!
      for(let d=.5;d<6;d+=.25)assert.ok(!w.wall(x+nx*d,z+nz*d,.32),String(id))
    }
  })
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {surveyCity} from './surveyCity.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {withPavlokichkaska} from '../src/places/scenery/pavlokichkaskaPlan.ts'
import {buildBuildings} from './passageGeometry.mjs'

test('every apartment block below three metres without a floor count has been reviewed',()=>{
  const low=surveyCity.buildings.filter(b=>b.type==='apartments'&&b.height!=null&&b.height<3&&!b.levels)
  assert.deepEqual(low.map(b=>b.id).sort(),[311086272,311086791])
  for(const {world:w} of [surveyWorld,packedWorld])for(const source of low){
    const b=w.city.buildings.find(b=>b.id===source.id)!
    assert.deepEqual(b.p,source.p)
    assert.equal(buildingStyle(b).levels,2)
    const [x,z]=b.p[0],[a,c]=b.p[2]
    assert.ok(w.wall((x+a)/2,(z+c)/2,.35))
    assert.equal(withPavlokichkaska(w.city),w.city)
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],w.height,lod)
      let top=-Infinity
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++)top=Math.max(top,p.getY(i))
        o.geometry.dispose()
      })
      assert.ok(top>w.height(x,z)+6,String(b.id))
    }
  }
})

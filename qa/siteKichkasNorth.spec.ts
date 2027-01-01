import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {buildingStyle} from '../src/buildingStyle.ts'

import {buildBuildings} from './passageGeometry.mjs'
import {roofTop} from '../src/roofTops.ts'

test('kichkas-north in the packed world',()=>{
  const b=packedWorld.world.city.buildings.find(b=>b.id===996875666)!
  assert.ok(b)
  assert.equal(buildingStyle(b).levels,2)
})

test('paired wings keep the same eaves and the walk in front stays open',()=>{
  const {world:w}=packedWorld
  const b=w.city.buildings.find(b=>b.id===996875666)!
  const roof=roofTop(w,b)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([b],w.height,lod)
    let peak=-Infinity
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let k=0;k<p.count;k++)peak=Math.max(peak,p.getY(k))
      o.geometry.dispose()
    })
    assert.ok(Math.abs(peak-roof.eaves-.98)<.03,[lod,peak,roof.eaves].join(','))
  }
  for(const edge of [29,33,39]){
    const [x,z]=b.p[edge],[u,v]=b.p[edge+1]
    const along=(s:number,r:number)=>w.wall(x+(u-x)*s-.498*r,z+(v-z)*s+.867*r,.32)
    assert.ok(along(.5,-.4))
    for(let i=1;i<20;i++)assert.ok(!along(i/20,1.4),edge+':'+i)
  }
})

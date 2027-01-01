import assert from 'node:assert/strict'
import test from 'node:test'
import {modules,modulePoint} from '../src/places/scenery/piskyModules.ts'
import {roofTop} from '../src/roofTops.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

test('Steshenka 18 has sixteen separate blocks and clear lanes',()=>{
  assert.equal(modules.length,16)
  for(const {world:w} of [packedWorld,surveyWorld]){
    for(const {id,u,v,w:width,d} of modules){
      const b=w.city.buildings.find(b=>b.id===id)!
      assert.equal(b.levels,1)
      assert.ok(w.wall(...modulePoint(u+width/2,v+d/2),.32))
      assert.ok(!w.wall(...modulePoint(u+width/2,v-1),.32),'door '+id)
    }
    for(const v of [30,47])for(let u=-1;u<109;u+=.5)
      assert.ok(!w.wall(...modulePoint(u,v),.4),[u,v].join(','))
    for(const u of [18,39,68,89])for(let v=-1;v<63;v+=.5)
      assert.ok(!w.wall(...modulePoint(u,v),.4),[u,v].join(','))
  }
})

test('the roofs keep their height across all three distances',()=>{
  const {world:w}=packedWorld
  for(const {id} of modules){
    const b=w.city.buildings.find(b=>b.id===id)!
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
      assert.ok(Math.abs(peak-roof.eaves)<.03,[id,lod,peak,roof.eaves].join(','))
    }
  }
})

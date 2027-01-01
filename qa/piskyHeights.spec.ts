import assert from 'node:assert/strict'
import test from 'node:test'
import {roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'

const blocks=[
  [112565555,5924.5,8838.8],[112569880,6241.6,8702.7],
  [112579547,5515.5,7858.1],[112678860,5212,8203],[113194801,5487.1,7246.6]
] as const

test('Pisky apartment blocks have nine floors and clear approaches in the game',()=>{
  const {world:w}=packedWorld
  for(const [id,x,z] of blocks){
    const b=w.city.buildings.find(b=>b.id===id)!
    const [a,,c]=b.p
    assert.equal(roofTop(w,b).style.levels,9,String(id))
    assert.ok(w.wall((a[0]+c[0])/2,(a[1]+c[1])/2,.32),String(id))
    assert.ok(!w.wall(x,z,.32),String(id))
  }
})

test('the six tall balcony rows of Nahnibidy 15 rise to the adjoining roof',()=>{
  const {world:w}=packedWorld
  const roof=(id:number)=>roofTop(w,w.city.buildings.find(b=>b.id===id)!)
  const block=roof(1465188506)
  assert.equal(block.style.levels,7)
  assert.ok(Math.abs(block.eaves-roof(113297367).eaves)<2)
  assert.ok(w.wall(5620,8086,.32)&&w.wall(5642,8115,.32))
  assert.ok(!w.wall(5679.4,8109.2,.32)&&!w.wall(5672.2,8023.3,.32))
})

test('Pisky upper floors remain visible at each detail level',()=>{
  const {world:w}=packedWorld
  for(const [id] of [...blocks,[1465188506]])for(const lod of [0,1,2] as const){
    const b=w.city.buildings.find(b=>b.id===id)!
    const mesh=buildBuildings([b],w.height,lod)
    let peak=-Infinity
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let k=0;k<p.count;k++)peak=Math.max(peak,p.getY(k))
      o.geometry.dispose()
    })
    assert.ok(peak>=roofTop(w,b).eaves-.02,id+' at LOD '+lod)
  }
})

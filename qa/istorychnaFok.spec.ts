import assert from 'node:assert/strict'
import {test} from 'node:test'
import {world,buildBuildings} from './passageGeometry.mjs'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import type {Building} from '../src/types.ts'

test('Istorychna 49-А has a public hall with two pitched roof faces below the flight envelope',()=>{
  const hall=world.city.buildings.find((b:Building)=>b.id===311086578)!
  const info=roofTop(world,hall)
  assert.equal(info.style.levels,2)
  assert.equal(info.style.publicHall,true)
  assert.equal(info.style.domesticBalconies,false)
  assert.equal(info.style.profile,undefined,'the stock facade keeps its entrances')
  assert.equal(hall.roof,'gabled')
  assert.equal(roofDeck(hall,info),undefined)
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([hall],world.height,lod,world.doors)
    let peak=0
    for(const mesh of group.children){
      const p=mesh.geometry.attributes.position
      for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
      mesh.geometry.dispose()
    }
    assert.ok(peak>info.eaves+2.4&&peak<=info.top,'ridge at detail '+lod)
  }
})

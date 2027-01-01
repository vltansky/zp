import assert from 'node:assert/strict'
import {test} from 'node:test'
import {world,player,buildBuildings} from './passageGeometry.mjs'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {inArea,distance,nearest} from '../src/geography.ts'
import type {Building} from '../src/types.ts'
import type {Doorway} from '../src/doorways.ts'

test('McFoxy at Sobornyi 39 keeps one accessible entrance and a flat two-storey roof',()=>{
  const b=world.city.buildings.find((b:Building)=>b.id===353746709)!
  const roof=roofTop(world,b)
  assert.equal(roof.style.levels,2)
  assert.equal(roof.pitched,false)
  assert.equal(roofDeck(b,roof),roof.eaves)
  for(const lod of [0,1,2] as const){
    const g=buildBuildings([b],world.height,lod,world.doors)
    let peak=-Infinity
    for(const mesh of g.children){
      if(!mesh.isMesh)continue
      const p=mesh.geometry.attributes.position
      for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
    }
    assert.ok(Math.abs(peak-roof.eaves)<.01)
    if(lod)continue
    const doors:Doorway[]=g.userData.doors
    assert.deepEqual(doors.map(d=>d.name),['McFoxy'])
    const d=doors[0]
    assert.ok(d.nx>.7&&d.nz<-.6)
    for(let r=.5;r<=7;r+=.25)assert.ok(player.free(d.x+d.nx*r,d.z+d.nz*r,false))
  }
})

test('the Sobornyi playground stays on the paved short end, clear of traffic',()=>{
  const apron=world.city.areas.find(a=>a.id===-353746709)!
  const play=world.city.details!.filter(d=>d.id==='sobornyi/39')
  assert.equal(play.length,1)
  assert.deepEqual(play[0].play?.map(p=>p.kind),['tower','slide'])
  for(const {x,z,length} of play[0].play!){
    assert.ok(x<5362&&inArea(x,z,apron))
    assert.ok(world.near(x,z).edges.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>(e.r.w+length)/2))
  }
})

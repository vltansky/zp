import assert from 'node:assert/strict'
import test from 'node:test'
import {laid} from '../src/childRail/plan.ts'
import {depot} from '../src/places/scenery/childrenDepot.ts'
import {roofTop} from '../src/roofTops.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {packedWorld} from './packedWorld.ts'

const {world:w}=packedWorld
test('both sidings approach the closed gates of a single children’s railway depot',()=>{
  const halls=w.city.buildings.filter(b=>b.id===depot.id)
  assert.equal(halls.length,1)
  assert.ok(w.wall(5068,6742,.32))
  for(const [track] of laid.slice(4,6)){
    const [x,z]=track.points.at(-1)!
    assert.ok(w.wall(x-.6,z+.6,.32))
    for(let d=.7;d<12;d+=.5)assert.ok(!w.wall(x+d,z-d,.32))
  }
  assert.ok(!w.wall(5040,6730,.32))
  assert.ok(!w.wall(5028,6788,.32))
})

test('depot roof and both gate panels survive every detail level',()=>{
  const b=w.city.buildings.find(b=>b.id===depot.id)!
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([b],w.height,lod)
    let peak=-Infinity
    const gates=new Set<number>()
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let k=0;k<p.count;k++){
        peak=Math.max(peak,p.getY(k))
        for(const [track] of laid.slice(4,6)){
          const [x,z]=track.points.at(-1)!
          if(Math.hypot(x-p.getX(k),z-p.getZ(k))<2&&Math.abs(p.getY(k)-w.height(x,z)-4.32)<.15)gates.add(x)
        }
      }
      o.geometry.dispose()
    })
    // The flight model allows 20 cm for a one-storey industrial cap, the street mesh adds 14 cm.
    assert.ok(Math.abs(peak-roofTop(w,b).eaves)<.07,String(lod))
    assert.equal(gates.size,2)
  }
})

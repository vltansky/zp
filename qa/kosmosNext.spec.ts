import assert from 'node:assert/strict'
import test from 'node:test'
import {Color} from 'three'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {world,buildBuildings} from './passageGeometry.mjs'
import type {Building} from '../src/types.ts'

// Wayback 11351. Check the surface, slopes and pairs at each detail level.
const roofs=[
  [195056839,0xdddddb,8,true],
  [195056852,0xdedfdc,4,true],
  [195056861,0x787b80,0,false],
  [195056697,0x797a7e,0,false],
  [1548299899,0x777f8a,0,false],
  [195056700,0x838185,0,false],
  [300754076,0x858994,4,false],
  [109442867,0xd1cec1,8,true],
  [109442855,0xdfdfd9,8,true],
  [109442876,0x767478,8,false],
  [195056701,0x898682,4,false],
  [109442861,0x898687,4,false],
  [195056702,0x9c958a,4,false],
  [195056849,0x5f5255,0,false],
  [195056703,0x7a7b80,0,false],
  [109442931,0xc8c6bc,8,true],
  [1115078007,0x959696,0,false],
  [273026106,0x81868b,0,false],
  [195056683,0x999792,0,false],
  [195056684,0x888a89,0,false],
] as const

for(const [id,tint,pairs,ridge] of roofs)test('Kosmos roof '+id,()=>{
  const house=world.city.buildings.find((b:Building)=>b.id===id)!
  const roof=roofTop(world,house)
  if(pairs)assert.equal(roofDeck(house,roof),undefined)
  for(const lod of [0,1,2] as const){
    const vents=new Set<string>()
    let cap=0,peak=0
    const group=buildBuildings([house],world.height,lod,world.doors)
    for(const mesh of group.children){
      if(!('geometry' in mesh))continue
      const {position:p,color:c}=mesh.geometry.attributes
      for(let i=0;c&&i<p.count;i++){
        const h=p.getY(i)-roof.eaves
        if(h<-.01)continue
        const color=new Color(c.getX(i),c.getY(i),c.getZ(i)).getHex()
        if(color===0x8c7c70&&Math.abs(h-(ridge?2.2:1.3))<.01)vents.add(p.getX(i)+','+p.getZ(i))
        if(color!==tint)continue
        if(Math.abs(h)<.01)cap++
        peak=Math.max(peak,h)
      }
      mesh.geometry.dispose()
    }
    assert.ok(cap>=4,'missing finish at LOD '+lod)
    assert.equal(peak>1.8,ridge)
    if(pairs){
      assert.equal(vents.size,pairs*8)
      assert.ok(roof.eaves+(ridge?2.34:1.44)<=roof.top)
    }
  }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {Color} from 'three'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {world,buildBuildings} from './passageGeometry.mjs'
import type {Building} from '../src/types.ts'

// Esri 11351, docs/places/kosmos.md. Check the actual cap, including bitumen.
const tones=[
  [195056690,0x898887],
  [195056694,0xb6a994],
  [195056771,0x838891],
  [195056778,0x898985],
  [195056785,0x847e79],
  [195056790,0xb7afa0],
  [195056798,0x818174],
  [195056799,0x67686b],
  [195056803,0x706967],
  [195056806,0xe2e2db],
  [195056810,0x848483],
  [195056820,0xb5aea0],
  [195056828,0x777e88],
  [195056829,0x917b70],
  [195056830,0x78777a],
  [195056831,0x746e6b],
  [195056835,0xb4a99b],
  [195056846,0x979896],
  [378537716,0x857a72],
  [378625041,0xc1383e],
]
const ridges=new Set([195056694,195056790,195056806,195056820,195056835,378625041])

for(const [id,tint] of tones)test('Kosmos surveyed roof '+id,()=>{
  const house=world.city.buildings.find((b:Building)=>b.id===id)!
  const roof=roofTop(world,house),raised=ridges.has(id)||id===378537716
  if(raised)assert.equal(roofDeck(house,roof),undefined)
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([house],world.height,lod,world.doors)
    let cap=0,peak=0,heads=0
    for(const mesh of group.children){
      if(!('geometry' in mesh))continue
      const {position:p,color:c}=mesh.geometry.attributes
      for(let i=0;c&&i<p.count;i++){
        const h=p.getY(i)-roof.eaves
        if(Math.abs(h-1.91)<.01)heads++
        if(h<-.01||new Color(c.getX(i),c.getY(i),c.getZ(i)).getHex()!==tint)continue
        if(Math.abs(h)<.01)cap++
        peak=Math.max(peak,h)
      }
      mesh.geometry.dispose()
    }
    assert.ok(cap>=4,'missing finish at LOD '+lod)
    assert.equal(peak>1.8,ridges.has(id))
    assert.ok(peak<=roof.top-roof.eaves)
    if(id===378537716)assert.ok(heads>=16)
  }
})

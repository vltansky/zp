import assert from 'node:assert/strict'
import test from 'node:test'
import {Color} from 'three'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import type {Building} from '../src/types.ts'
import {world,buildBuildings} from './passageGeometry.mjs'

// Original image edge, number of rooms and tone from the rotated sheets.
// Rows marked true run along the axis.
const grey=0x787a7c,light=0x909294,warm=0x746965
const sheets:[number,number,number,number,boolean?][]=[
  [198124897,1,4,warm],[1541094822,0,0,grey],[1541094821,1,0,0x777273],
  [200241897,3,4,grey],[200241938,2,4,light],[200241839,1,2,grey],
  [112260625,0,0,grey],[112313140,1,0,grey],[200241898,2,4,grey],
  [112313145,0,0,grey],[200241778,0,0,grey],[51014135,0,2,grey],
  [1454783520,1,4,light],[51014132,1,2,grey],[51014148,0,2,grey,true],
  [99860863,2,4,light],[51014154,0,2,0x965f50,true],[99860875,1,4,grey],
  [200241812,0,5,warm],[51014123,1,3,light,true]
]

for(const [id,edge,count,tint,centred] of sheets)test('Baburka roof '+id,()=>{
  const house:Building=world.city.buildings.find((b:Building)=>b.id===id)
  const roof=roofTop(world,house),tone=new Color(tint),lid=new Color(0x807e79)
  assert.equal(roofDeck(house,roof),count?undefined:roof.eaves)
  const [x,z]=house.p[edge],[u,v]=house.p[(edge+1)%4]
  const length=Math.hypot(u-x,v-z)
  const depth=(a:number,b:number)=>((u-x)*(b-z)-(v-z)*(a-x))/length
  const width=depth(...house.p[(edge+3)%4])
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([house],world.height,lod,world.doors)
    let corners=0
    const centres=new Set<number>()
    for(const mesh of group.children){
      if(!mesh.geometry)continue
      const {position:p,color:c}=mesh.geometry.attributes
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getZ(i),h=p.getY(i)-roof.eaves
        if(Math.abs(h)<.001&&house.p.some(([px,pz])=>Math.hypot(px-a,pz-b)<.001)
          &&c&&Math.abs(c.getX(i)-tone.r)+Math.abs(c.getY(i)-tone.g)+Math.abs(c.getZ(i)-tone.b)<.001)corners++
        if(Math.abs(h-2.35)>.001||!c||Math.abs(c.getX(i)-lid.r)>.001)continue
        const d=depth(a,b),along=((u-x)*(a-x)+(v-z)*(b-z))/length
        assert.ok(d>0&&d<width&&along>0&&along<length)
        assert.ok(Math.abs(d-(centred?width/2:3.55))<2.16)
        centres.add(Math.floor(along*count/length))
      }
      mesh.geometry.dispose()
    }
    assert.ok(corners>=4,'cap colour LOD '+lod)
    assert.equal(centres.size,count,'room count LOD '+lod)
  }
})

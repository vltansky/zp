import assert from 'node:assert/strict'
import test from 'node:test'
import {Color} from 'three'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import type {Building} from '../src/types.ts'
import {world,buildBuildings} from './passageGeometry.mjs'

// Edge, count and top of the visible structures. Tone is sampled at the
// original corners or, for schools, on the separate large hall.
const cases:[number,number,number?,number?,number?][]=[
  [200241867,0x787a7c,2,4],[99860882,0x909294,3,2,1.1],
  [99860866,0x605456],[99860871,0x787a7c,0,4],[310983687,0x787a7c,2,4],
  [146238475,0x787a7c,1,3],[99860861,0x909294,0,4],[528866287,0x787a7c,2,4],
  [99860858,0x64666e,0,4],[99860868,0x655759],[310983696,0x808991],
  [99860876,0x787a7c,1,4],[99145203,0xd6d8d7,1,1,.85],[99860864,0x787a7c,0,4],
  [99858305,0x787a7c],[99858314,0x615457],[200241954,0x909294],
  [6302546,0x787a7c,0,2,1],[99857510,0x82836f],[99857507,0x8d5f55]
]
for(const [id,tint,edge=0,count=0,h=2.35] of cases)test('Baburka roof '+id,()=>{
  const house:Building=world.city.buildings.find((b:Building)=>b.id===id)
  const roof=roofTop(world,house),lid=new Color(0x807e79),tone=new Color(tint),school=house.type==='school'
  if(count)assert.equal(roofDeck(house,roof),undefined)
  const [x,z]=house.p[edge],[u,v]=house.p[(edge+1)%4],length=Math.hypot(u-x,v-z)
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([house],world.height,lod,world.doors)
    let corners=0
    const spans=new Set<number>()
    for(const mesh of group.children){
      if(!mesh.geometry)continue
      const {position:p,color:c}=mesh.geometry.attributes
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getZ(i),height=p.getY(i)-roof.eaves
        if(Math.abs(height-(school?.05:0))<.001&&c&&
          Math.abs(c.getX(i)-tone.r)+Math.abs(c.getY(i)-tone.g)+Math.abs(c.getZ(i)-tone.b)<.001)corners++
        if(!count||Math.abs(height-h)>.001)continue
        if(h===2.35&&(!c||Math.abs(c.getX(i)-lid.r)>.001))continue
        const along=((u-x)*(a-x)+(v-z)*(b-z))/length,d=((u-x)*(b-z)-(v-z)*(a-x))/length
        if(id===99145203){assert.ok(Math.abs(d-6.8)<.01);spans.add(0);continue}
        assert.ok(along>0&&along<length&&d>0&&d<(id===6302546?14:6),JSON.stringify({along,d,h}))
        spans.add(Math.floor(along*count/length))
      }
      mesh.geometry.dispose()
    }
    assert.ok(corners>=4,'cap colour LOD '+lod)
    assert.equal(spans.size,count,'raised sections LOD '+lod)
  }
})

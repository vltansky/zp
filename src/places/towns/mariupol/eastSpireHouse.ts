import {Face} from '../../../masonry.ts'
import {prism,tangent,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {avenueWall,balcony,balustrade,eaveHeight,storeys} from './parts/avenueHouse.ts'
import {archedWindow,framedWindow,type Lod} from './parts/openings.ts'
import {hippedRoof} from './parts/roofs.ts'

// The ochre house with the belvedere and thin spire, from the same aerial photograph.
const coat={wall:0xb8956a,trim:0xded6c6,ground:0x8a4a36,shop:0xcfc6b4},roof=0x85888a,stone=0xb9a78a

function tower(f:Face,x:number,y:number,bottom:number,lod:Lod){
  const w=7.2,d=.9,base=y+eaveHeight,axis=[x,d-w/2] as const
  f.box(x,bottom,w,base+2.6-bottom,d,w,stone,true)
  archedWindow(f,x,y+.1,2.8,4.4,d+.03,lod,{frame:coat.trim,pane:12})
  for(const h of storeys.slice(1)){
    framedWindow(f,x,y+h+.75,2.3,2.1,d+.03,lod,coat.trim,2)
    if(lod<2)balcony(new Face([f.x-f.v*d,f.z+f.u*d],[f.x-f.v*d+f.u,f.z+f.u*d+f.v],f.batches),x,y+h+.5,3.6,stone,lod)
  }
  const sill=base+2.6,lintel=sill+5.1
  f.box(x,sill,w+.8,.4,d+.4,w+.8,coat.trim,true)
  // Open belvedere: corner piers and two posts a side around a recessed core.
  f.box(x,sill+.4,3.4,lintel-sill-.4,d-(w-3.4)/2,3.4,0x6d5f4c,true)
  f.box(x,lintel,w,1.1,d,w,stone,true)
  for(let k=0;k<4;k++){
    const s=tangent(f,axis,w/2,Math.PI/2+k*Math.PI/2)
    for(const u of [-3,-1,1,3])s.box(u,sill+.4,Math.abs(u)>2?1.2:.5,lintel-sill-.4,-.02,Math.abs(u)>2?1.2:.5,stone,true)
    if(lod<2)balustrade(s,sill+.4,coat.trim,lod,-w/2+.4,w/2-.4)
    if(!lod)for(let i=0;i<9;i++)s.box(-3.2+i*.8,lintel+.75,.34,.35,.3,.3,coat.trim)
  }
  f.box(x,lintel+1.1,w+1.6,.4,d+.8,w+1.6,coat.trim,true)
  f.box(x,lintel+1.5,w-.6,.5,d-.3,w-.6,stone,true)
  const t=lintel+2
  prism(f,axis,[[4.1,t],[1,t+1.3],[.8,t+2]],4,Math.PI/4,roof)
  turned(f,axis,[[.55,t+2],[.7,t+2.5],[.25,t+3.1],[.17,t+4],[.05,y+40],[0,y+40.1]],[10,6,4][lod],0x77736c)
  if(lod<2)turned(f,axis,[[0,t+4.5],[.38,t+4.9],[0,t+5.3]],8,0x77736c)
}

export const place:Place={name:'mariupolEastSpireHouse',buildings:[[251729036,{
  shell({building,b,ring,y,bottom,cap,lod}){
    const p=building.p
    if(p.length!==12)return false
    const eave=y+eaveHeight+.05
    hippedRoof(b,ring,eave,2.1,4,roof,cap)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),front=a===p[5],flank=a===p[6]
      avenueWall(f,y,bottom,front||flank?coat:{...coat,ground:coat.wall},lod,{shops:front||flank,balconies:front?4:5})
      if(front||flank)balustrade(f,eave,coat.trim,front?lod:lod===0?1:2)
      if(front)tower(f,12,y,bottom,lod)
    }
    return true
  },
}]]}

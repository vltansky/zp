import {Face} from '../../../masonry.ts'
import {tangent,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {avenueWall,balcony,balustrade,eaveHeight,storeys} from './parts/avenueHouse.ts'
import {archedWindow,bays,framedWindow,type Lod} from './parts/openings.ts'
import {gable,hippedRoof} from './parts/roofs.ts'

// The pale house with the crowned tower, from an aerial photograph of the square.
const coat={wall:0xdfdcd3,trim:0xffffff,ground:0xcfccc3,shop:0xb9b6ae},roof=0x8c8f91

function tower(f:Face,x:number,y:number,bottom:number,lod:Lod){
  const w=7.2,d=.6,c=coat.trim,base=y+eaveHeight
  f.box(x,bottom,w,base+5-bottom,d,w,coat.wall,true)
  for(const [k,h] of storeys.entries()){
    for(const u of [-1.55,1.55])framedWindow(f,x+u,y+h+(k?.75:.9),1.3,2,d+.03,lod,c,k%3)
    if(k>1&&lod<2){
      const front=new Face([f.x-f.v*d,f.z+f.u*d],[f.x-f.v*d+f.u,f.z+f.u*d+f.v],f.batches)
      balcony(front,x,y+h+.5,5.6,c,lod)
    }
  }
  f.box(x,base+4.7,w+.9,.45,d+.45,w+.9,c,true)
  const core=5.9,low=base+5.15,high=6.1,axis=[x,d-w/2] as const
  f.box(x,low,core,high,d-(w-core)/2,core,coat.wall,true)
  for(let k=0;k<4;k++){
    const s=tangent(f,axis,core/2,Math.PI/2+k*Math.PI/2),t=tangent(f,axis,w/2,Math.PI/2+k*Math.PI/2)
    if(k!==0)framedWindow(t,0,base+1.4,1.4,2.1,.03,lod,c,1)
    archedWindow(s,0,low+.5,1.9,4.6,.03,lod,{frame:c,pane:2})
    for(const u of [-1.95,1.95])s.box(u,low,.75,high,.5,.5,c)
    if(lod<2)balustrade(t,low,c,lod===0?0:1,-w/2+.2,w/2-.2)
    // Crown: a raised centre tooth between two lower ones on every side.
    for(const [u,h] of [[-2.3,1],[0,1.75],[2.3,1]])s.box(u,low+high+.55,1.25,h,.45,.4,c,true)
  }
  f.box(x,low+high,core+1.5,.6,d-(w-core)/2+.75,core+1.5,c,true)
  const top=low+high+.55,n=[14,8,5][lod]
  f.box(x,top,2.6,1.6,d-w/2+1.3,2.6,c,true)
  turned(f,axis,[[1,top+1.6],[1.1,top+2],[.55,top+2.5],[.85,top+3.1],[.3,top+3.7],[.12,top+4.4],[0,top+6]],n,c)
}

export const place:Place={name:'mariupolWestSpireHouse',buildings:[[129411718,{
  shell({building,b,ring,y,bottom,cap,lod}){
    const p=building.p
    if(p.length!==10)return false
    const eave=y+eaveHeight+.05
    hippedRoof(b,ring,eave,1.9,4,roof,cap)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),front=a===p[0],flank=a===p[9]
      avenueWall(f,y,bottom,coat,lod,front?{loggias:[3,10]}:{shops:flank,balconies:flank?6:5})
      if(f.length>10)balustrade(f,eave,coat.trim,front?lod:lod===0?1:2)
      if(!front)continue
      const x=f.length*.385
      f.box(x,eave,8.4,1.5,.34,.5,coat.wall,true)
      gable(f,x-4.6,x+4.6,eave+1.5,eave+3.3,.36,coat.trim)
      gable(f,x-3.5,x+3.5,eave+1.68,eave+2.95,.4,coat.wall)
      f.poly([x+4.6,eave+1.5,-.1],[x-4.6,eave+1.5,-.1],[x,eave+3.3,-.1],[x,eave+3.3,-.1],coat.trim)
      if(!lod)for(const u of bays(x-3,x+3,3))f.panel(u,eave+.25,1.1,1,.36,coat.trim)
      tower(f,f.length-11.5,y,bottom,lod)
    }
    return true
  },
}]]}

import {markDoor} from '../doorways.ts'
import {Face,type Vertex} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import type {Place} from './place.ts'

const office=interiors.indexOf('office')
const red=0xb11b23,steel=0xc4c0b7,joint=0x686761,frame=0x323b42

function portal(f:Face,x:number,h:number,lod:number){
  f.box(x,h-.19,5.2,.27,.81,.83,steel,true)
  f.box(x,h,3.4,2.95,.15,.15,frame)
  for(const side of [-1,1]){
    f.box(x+side*2.13,h,.89,6.28,.28,.29,red,true)
    f.box(x+side*2.13,h,.91,.26,.3,.32,joint)
    displayGlass(f,x+side*.8,h+.09,1.51,2.7,office,[side<0?0:1,2,3.2],false,.17)
    if(!lod)f.box(x+side*.18,h+.79,.04,.72,.26,.1,steel)
  }
  f.box(x,h+2.95,3.4,3.33,.23,.24,0xeae9e6)
  f.text('TOYOTA',x,h+3.26,.86,.26,red)
  if(lod!==2){
    const ring=(rx:number,ry:number,offset:number)=>{
      const at=(i:number,d:number):Vertex=>{
        const a=i*Math.PI/12
        return [x+Math.cos(a)*(rx-d),h+5.13+offset+Math.sin(a)*(ry-d),.26]
      }
      for(let i=0;i<24;i++)f.poly(at(i,0),at(i+1,0),at(i+1,.1),at(i,.1),joint)
    }
    ring(1.32,.82,0)
    ring(.34,.79,0)
    ring(.94,.31,.45)
  }
  if(!lod)markDoor(f,'shop',x,h,{name:'Toyota'})
}

export const place:Place={name:'toyota',buildings:[[354851910,{facade({building,b,ring,bottom,top,lod,elevation}){
  if(ring.length!==4)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length,x=w/2
    const grade=(s:number)=>elevation(f.x+s*f.u,f.z+s*f.v)
    const h=grade(x)
    f.panel(x,bottom,w,top-bottom,0,steel)
    f.box(x,top-.18,w+.14,.18,.09,.12,joint,true)
    f.panel(x,bottom,w,h+.33-bottom,.025,joint)
    if(!lod){
      for(let y=top-.84;y>bottom;y-=.72)f.panel(x,y,w,.04,.021,joint)
      for(let s=3.6;s<w;s+=3.6)f.panel(s,bottom,.04,top-bottom,.022,joint)
    }
    // Long glazed frontage towards the riverside service lane.
    if(a!==building.p[0])continue
    const head=h+6.68
    f.panel(x,h+.34,48,head-h-.34,.043,frame)
    for(let k=0;k<20;k++){
      const s=x+(k-9.5)*2.4
      if(Math.abs(s-x)<2.4)continue
      displayGlass(f,s,h+.39,2.32,6.22,office,[k<9?k:k-11,9,21.6],false,.074)
      f.panel(s,h+3.62,2.37,.1,.086,frame)
    }
    f.box(x,head,48.4,.13,.21,.22,steel,true)
    for(const side of [-1,1])f.box(x+side*13.35,h+.23,21.7,.16,.18,.19,steel,true)
    portal(f,x,h,lod)
    f.box(x+13,head+.64,13.8,1.66,.18,.2,0xebeae6,true)
    f.text('ВОСТОК АВТОМИР',x+13,head+.92,1.1,.2,frame)
  }
  return true
}}]]}

import {column,inward,rake} from '../classicalParts.ts'
import {markDoor} from '../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face,type Vertex} from '../masonry.ts'
import {axes,depth,hall,stair} from './entrances/peremohy24.ts'
import type {Place} from './place.ts'

const stone=0x94897f,wall=0xdcd3c5,trim=0xf7efdd,shade=0x706459,frame=0xfff5e2

function windowBay(f:Face,x:number,y:number,round:boolean,lod:number){
  f.panel(x,y,1.8,2.04,.057,trim)
  f.pane(x,y+.13,1.38,1.83,.08,3,0x777c81)
  f.panel(x,y+.1,.065,1.88,.099,frame)
  if(lod<2){
    f.box(x,y-.05,2,.14,.23,.24,trim)
    f.panel(x,y+1.54,1.39,.07,.1,frame)
  }
  if(!round)return
  const h=y+2,n=lod===2?5:10
  const at=(i:number,r:number):Vertex=>[x+r*Math.cos(i*Math.PI/n),h+r*Math.sin(i*Math.PI/n),.09]
  for(let i=0;i<n;i++){
    f.poly([x,h,.09],at(i,.69),at(i+1,.69),[x,h,.09],shade)
    f.poly(at(i,.69),at(i,.91),at(i+1,.91),at(i+1,.69),trim)
  }
}

function porch(f:Face,g:number,lod:number){
  const m=f.length/2,h=g+8.02
  for(let i=0;i<stair.count;i++){
    const d=stair.landing+i*tread
    f.box(m,g-i*riser-1.6,stair.width,1.6,d,i?tread:d,stone)
  }
  for(const x of axes){
    f.box(m+x,g,1.28,.66,depth+.64,1.28,stone)
    const at=inward(f,m+x,depth)
    column(f.batches,at,g+.66,h,.51,lod===2?8:16,trim)
    f.box(m+x,h-.31,1.29,.31,depth+.645,1.29,trim)
    if(lod<2)column(f.batches,at,g+.66,g+.91,.61,16,trim)
  }
  f.panel(m,g,2.6,3.32,.12,trim)
  f.panel(m,g,2.17,2.96,.17,0x513e33)
  if(!lod){
    f.panel(m,g,.045,2.94,.21,shade)
    markDoor(f,'door',m,g)
  }
  f.box(m,h,12.9,1.27,4.13,4.16,trim,true)
  const y=h+1.27
  f.box(m,y-.24,13.43,.24,4.4,4.42,wall,true)
  for(const s of [-1,1]){
    const l=m+Math.min(s,0)*6.45,r=l+6.45,a=y+(s===1?2.52:0),b=y+(s===1?0:2.52)
    f.poly([l,y,4.12],[r,y,4.12],[r,b,4.12],[l,a,4.12],trim)
    rake(f,l,a,r,b,.32,4.42,4.48,wall)
  }
  const at=(i:number):Vertex=>[m+.39*Math.cos(i*Math.PI/6),y+1.19+.39*Math.sin(i*Math.PI/6),4.16]
  for(let j=0;j<12;j++)f.poly([m,y+1.19,4.16],at(j),at(j+1),[m,y+1.19,4.16],shade)
}

export const place:Place={name:'peremohy-24',buildings:[[hall,{facade({building:{p},b,elevation,bottom,top,lod}){
  if(p.length!==4)return false
  for(let i=0;i<4;i++){
    const f=new Face(p[(i+1)%4],p[i],b),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,wall)
    f.panel(m,bottom,w,top-12.3-bottom,.04,stone)
    f.box(m,top-.55,w,.55,.34,.37,trim,true)
    const front=i===1
    for(const x of [.64,w-.64])f.box(x,top-12.3,.92,11.75,.13,.15,trim)
    const n=i%2?9:5
    for(let j=0;j<n;j++){
      const x=m+(j-(n-1)/2)*(i%2?3.34:3.38)
      if(!front||j!==4)windowBay(f,x,top-11.5,true,lod)
      windowBay(f,x,top-7.84,false,lod)
      if(!front||Math.abs(j-4)>1)windowBay(f,x,top-4.25,true,lod)
    }
    if(front)porch(f,floorAboveStairToe(...inward(f,m,0),f.u,f.v,elevation,stair),lod)
  }
  return true
}}]]}

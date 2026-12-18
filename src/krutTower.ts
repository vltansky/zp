import {Face,hash,type Batches} from './masonry.ts'
import type {Elevation,Point} from './types.ts'
import {condenser} from './fittings.ts'
import {krutRise,krutWall,type KrutSection} from './krutTowerPlan.ts'

type Cap=(b:Batches,ring:Point[],top:number,tint:number)=>void
type Lod=0|1|2
const white=0xe8e6dd,iron=0x686d6b,slab=0xc4beb0,roof=0x973939

function ridge(f:Face,part:KrutSection,lod:Lod){
  const {top,depth}=part
  const a=part.front===9?.48:.32,b=f.length-(part.front===11?2.12:.44)
  const e=top+.065,m=-depth/2,h=e+2.42,d=-depth+.21
  f.poly([a,e,-.12],[b,e,-.12],[b,h,m],[a,h,m],roof)
  f.poly([b,e,d],[a,e,d],[a,h,m],[b,h,m],0x773634)
  f.poly([a,e,d],[a,e,-.12],[a,h,m],[a,h,m],part.tint)
  f.poly([b,e,-.12],[b,e,d],[b,h,m],[b,h,m],part.tint)
  f.box((a+b)/2,h-.095,b-a,.164,m+.127,.254,0x83312d,true)
  for(let i=0;i<3;i++){
    const x=a+(b-a)*(.19+i*.31)
    f.box(x,top+.31,.73,2.43,m+2.13,.84,part.tint,true)
    if(lod!==2)f.box(x,top+2.74,.91,.137,m+2.21,1.021,iron,true)
  }
}

function arch(f:Face,x:number,top:number,w:number,lod:Lod){
  const h=.933,r=(w-.27)/2
  const edge=(i:number)=>x+Math.cos(i*Math.PI/12)*r
  const crown=(i:number)=>top+.09+Math.sin(i*Math.PI/12)*.735
  for(let i=0;i<12;i++){
    const a=edge(i+1),b=edge(i)
    f.poly([a,crown(i+1),1.063],[b,crown(i),1.063],[b,top+h,1.063],[a,top+h,1.063],white)
    if(lod<2)f.poly([b,crown(i),1.063],[a,crown(i+1),1.063],[a,crown(i+1),.74],[b,crown(i),.74],slab)
  }
  for(const side of [-1,1])f.box(x+side*(r+.062),top-.07,.134,h+.07,1.065,.329,white,true)
  f.box(x,top+h,w+.056,.078,1.079,.354,slab,true)
}

function roundRail(f:Face,x:number,y:number,w:number,lod:Lod,seed:number){
  const half=w*.5
  const enclosed=hash(seed)>.72
  // Only the parapet rounds the corners. A straight soffit behind it keeps
  // the recess legible at street level without piling up overlapping slabs.
  f.box(x,y-.131,w-.11,.147,.879,.91,slab)
  f.panel(x,y+.014,w-.074,2.854,.046,0x777169)
  f.roomWindow(x,y+.102,w*.63,2.377,.071,seed%12,0xb7c4bd)
  if(lod===2){
    f.panel(x,y,w,.957,1.01,white)
    return
  }
  const a=x-half+.31,b=x+half-.31
  f.panel(x,y,b-a,.946,1.046,white)
  if(enclosed)f.pane(x,y+.946,b-a,1.954,1.039,(seed+1)%12)
  for(const side of [-1,1]){
    const u=x+side*(half-.31),end=x+side*half
    const l=(v:number)=>u+side*Math.sin(v)*.31
    const d=(v:number)=>.739+.307*Math.cos(v)
    for(let i=0;i<3;i++){
      const q=(side===1?i:i+1)*Math.PI/6,t=q+side*Math.PI/6
      f.poly([l(q),y,d(q)],[l(t),y,d(t)],[l(t),y+.947,d(t)],[l(q),y+.947,d(q)],white)
      if(enclosed)f.poly([l(q),y+.947,d(q)],[l(t),y+.947,d(t)],[l(t),y+2.913,d(t)],[l(q),y+2.913,d(q)],0xb8bfc1)
    }
    f.box(end,y,.079,.944,.748,.789,white,true)
    if(!lod&&enclosed)f.box(u,y+.941,.052,1.988,1.074,.085,white,true)
  }
  if(!lod)f.box(x,y+.901,b-a,.062,1.063,.148,slab,true)
}

function screen(f:Face,x:number,base:number,top:number,w:number,lod:Lod){
  const y=base+krutRise+.126,h=top-y
  f.panel(x,y,w,h,.072,0x446359)
  for(let i=1;i<Math.round(h/krutRise);i++)f.box(x,y+i*krutRise-.16,w,.809,.542,.569,white)
  const strips=lod===2?5:15
  for(let i=0;i<strips;i++){
    const at=x+w*((i+.5)/strips-.5)
    f.box(at,y,w*.49/strips,h,.761,.191,white)
  }
  f.box(x,y-.166,w+.27,.18,.94,.971,slab)
}

function windows(f:Face,part:KrutSection,index:number,kind:string,height:Elevation,lod:Lod){
  const w=f.length,{top,levels,base,tint}=part
  const open=kind==='front'||kind==='end'||kind==='stair'||kind==='side'&&w>17
  const stair=kind==='stair'
  const count=open?Math.max(5,Math.round(w/3.12)):w>9?2:1
  const pitch=w/count,center=Math.floor(count/2)
  const twin=kind==='front'||kind==='end'
  for(let i=0;i<count;i++){
    const x=(i+.5)*pitch,k=index*79+i*343
    const grade=height(f.x+f.u*x,f.z+f.v*x)
    const spine=stair&&i===center
    const balcony=open&&!spine&&(i===center||i===center-1||stair&&i===center+1||count>=7&&(i===0||i===count-1))
    if(spine){
      screen(f,x,base,top,pitch-.16,lod)
      f.box(x,grade-.27,2.52,2.78,.139,.154,0x7d715d)
      f.pane(x,grade+.113,2.17,2.262,.149,12)
      f.box(x,grade+2.568,3.356,.254,1.38,1.413,tint)
      continue
    }
    if(balcony){
      for(const side of [-1,1])f.box(x+side*(pitch/2-.065),base+krutRise,.124,top-base-krutRise,.794,.819,tint)
      if(twin&&i>=center-1&&i<=center)arch(f,x,top,pitch-.026,lod)
    }
    for(let j=0;j<levels;j++){
      const y=base+j*krutRise,seed=k+j*57
      if(j&&balcony){
        roundRail(f,x,y+.154,pitch-.181,lod,seed)
        continue
      }
      const sill=Math.max(y+1.026,grade+.43),h=y+2.54-sill
      if(h<.63)continue
      const span=open?1.58:1.011
      f.roomWindow(x,sill,span,h,.051,seed%12)
      if(!lod){
        f.box(x,sill-.064,span+.115,.069,.151,.166,slab)
        if(open&&!balcony&&hash(seed+33)>.922)condenser(f,x+.365,sill-.779)
      }
    }
  }
}

export function krutTower(parts:KrutSection[],b:Batches,height:Elevation,lod:Lod,cap:Cap){
  for(const part of parts){
    const {ring,top,tint,base}=part
    cap(b,ring,top,0x766963)
    for(let i=0;i<ring.length;i++){
      const wall=krutWall(parts,part,i)
      if(!wall)continue
      const {index,kind,low}=wall,f=new Face(ring[i],ring[(i+1)%ring.length],b),w=f.length
      f.panel(w/2,low,w,top-low,0,tint,b.stucco,4.2,.72)
      if(kind==='party')continue
      if(index===part.front)ridge(f,part,lod)
      f.panel(w/2,low,w,base+.68-low,.021,0xb2a08c,b.basement,2.41,.71)
      f.box(w/2,top-.28,w+.08,.28,.927,.95,white)
      if(kind==='front'||kind==='stair')f.box(w/2,top-.071,w+.065,.117,.964,.112,roof)
      windows(f,part,index,kind,height,lod)
      if(lod<2&&w>9)f.patina(w/2,base-.47,w-.69,1.58,.033,1)
    }
  }
}


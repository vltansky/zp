import {stateFlag,flyFlag} from '../../../flagCloth.ts'
import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {axes,band,block,outline,sides,type Lod,type Rect} from './parts/masses.ts'
import {door,sash} from './parts/openings.ts'
import {trident} from './parts/trident.ts'

// Photographs of 2014-2016 on the square, and an evening view of the whole front.
const wall=0xcfc6b0,stone=0xe4ddcc,plinth=0x6f6b63,roof=0x77736b,wood=0x4b3427
const trim={trim:stone}
const wing=14.6,proud=.7,deep=-15.5
const rows=[1.7,6.5,11,15.4] as const

function windows(f:Face,xs:readonly number[],g:number,lod:Lod,skip:readonly number[]=[]){
  for(const [k,x] of xs.entries())for(const [j,y] of rows.entries()){
    if(!j&&skip.includes(k))continue
    sash(f,x,g+y,1.9,j===1?2.9:2.5,0,lod,{...trim,band:.16,sill:true,hood:j===1&&lod<2})
  }
}

function cornice(f:Face,r:Rect,y:number,lod:Lod){
  band(f,r,y,.5,.25,stone)
  band(f,r,y+.5,.45,1.05,stone)
  if(lod)return
  const [x0,x1,,front]=r
  for(let x=x0+.5;x<x1;x+=1.1)f.box(x,y+.18,.38,.32,front+.9,.7,stone)
}

function emblem(f:Face,x:number,y:number,d:number,lod:Lod){
  f.box(x,y,3.1,3.5,d,.3,0x0a57b7,true)
  f.box(x,y-.25,7.4,.3,d+.1,.5,stone,true)
  trident(f,x,y+.3,2.9,d+.04,lod,0xf4c400)
  for(const s of [-1,1])for(let i=0;i<4;i++)
    f.box(x+s*(2+i*.55),y,.5,2.3-i*.5,d-.03,.24,stone,true)
}

function front(f:Face,bottom:number,g:number,lod:Lod){
  const w=f.length,high=g+20.2,top=g+23,m=w/2
  const centre:Rect=[wing,w-wing,deep,0]
  const ends:Rect[]=[[0,wing,deep,proud],[w-wing,w,deep,proud]]
  for(const r of [centre,...ends]){
    block(f,r,bottom,high,wall)
    band(f,r,bottom,g+1-bottom,.12,plinth)
    cornice(f,r,high,lod)
    block(f,[r[0]+.1,r[1]-.1,r[2]+.1,r[3]-.1],high+.95,r===centre?top:top+.5,wall)
    band(f,r,r===centre?top:top+.5,.25,.15,stone)
  }
  const face=sides(f,centre)[0],l=face.length,bay=l/11
  const xs=axes(0,l,11),entries=[4,5,6]
  windows(face,xs,g,lod,entries)
  for(const k of entries){
    face.panel(xs[k],g+.5,2.7,4.1,.03,stone)
    door(face,xs[k],g+.5,2,3.4,.04,lod,wood)
  }
  for(let k=1;k<=10;k++){
    const x=k*bay
    face.box(x,g-.3,1.9,1.9,1.2,1.3,plinth)
    face.box(x,g+1.6,1.3,high-g-1.6,.85,1,stone)
    if(lod===2)continue
    face.box(x,g+1.6,1.6,.5,1,1.1,stone)
    face.box(x,high-1.5,1.55,1.5,.98,1.1,stone)
    if(!lod)for(const q of [-.5,0,.5])face.box(x+q,high-1.25,.28,.8,1.1,.14,stone)
  }
  for(let i=0;i<3;i++)face.box(l/2,g-.6,3.4*bay,1.1-i*.17,2+i*.4,1.3,0x9a948a)
  for(const r of ends)for(const [i,side] of sides(f,r).entries()){
    if(i!==0&&i!==(r===ends[0]?3:1))continue
    windows(side,axes(.6,side.length-.6,3),g,lod)
  }
  block(f,[m-9,m+9,-2,0],top,top+1.6,wall)
  block(f,[m-9.2,m+9.2,-2.2,.2],top+1.6,top+1.85,stone)
  emblem(f,m,top+1.9,0,lod)
  f.box(m,top+1.6,.14,10.2,-1,.14,0xd8d8d4,true)
  flyFlag(f,m,top+11.6,-1,3.3,2.2,stateFlag,lod)
}

export const place:Place={name:'kherson-administration',buildings:[[2168547,{shell({building:{p},b,ring,y,bottom,cap,lod}){
  if(p.length!==8)return false
  // The rear court wings are plain and a storey lower. No photograph shows them.
  const high=y+17.6
  for(const f of outline(b,ring)){
    const w=f.length,n=Math.floor(w/4.6)
    if(w>80)continue
    f.panel(w/2,bottom,w,high-bottom,0,wall)
    f.panel(w/2,bottom,w,y+1-bottom,.03,plinth)
    f.box(w/2,high-.5,w+.5,.5,.3,.3,stone)
    for(const x of axes(.8,w-.8,Math.max(1,n)))for(const row of rows.slice(0,3))sash(f,x,y+row,1.7,2.3,0,lod,{...trim,band:lod?0:.14})
  }
  cap(b,ring,high,roof)
  front(new Face(p[3],p[2],b),bottom,y,lod)
  return true
}}]]}

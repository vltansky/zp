import {inward} from '../classicalParts.ts'
import {markDoor} from '../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {palace,stair} from './entrances/titanPalace.ts'

const plaster=0xe2bba5,cream=0xf3dfc8,frame=0x504b47,stone=0x847b72,slate=0x626264
type Lod=0|1|2

function glazing(f:Face,x:number,y:number,w:number,h:number,lod:Lod){
  f.panel(x,y,w,h,.045,frame)
  if(lod===2)return
  f.pane(x,y+.1,w-.2,h-.2,.064,3,0x85929a)
  if(lod)return
  for(const d of [-1,0,1])f.panel(x+w*d/4,y,.073,h,.084,frame)
  f.panel(x,y+h*.71,w,.094,.085,frame)
}

function lobby(f:Face,g:number,roof:number,bottom:number,lod:Lod){
  const w=f.length,m=w*stair.center,n=16,span=(w-6)/n
  f.panel(w/2,bottom,w,g+.51-bottom,.02,stone,f.batches.basement)
  for(let i=0;i<n;i++){
    const x=3+(i+.5)*span
    glazing(f,x,g+4.3,span-.1,roof-g-5.67,lod)
    if(Math.abs(x-m)>7.2)glazing(f,x,g+.53,span-.1,3.48,lod)
    if(lod<2&&i%2===0)f.box(x-span/2,g+.43,.19,roof-g-1.68,.21,.18,frame)
  }
  f.box(w/2,g+4.04,w-5.9,.23,.31,.29,cream)
  for(const x of [1.5,w-1.5])f.box(x,bottom,3,roof-bottom,.37,.41,plaster)
  f.box(w/2,roof-1.29,w,1.15,.35,.41,cream)
  f.panel(m,g,14.7,3.84,.23,frame)
  for(let i=-3;i<=3;i++){
    const x=m+1.96*i
    f.panel(x,g+.21,1.86,2.75,.25,0x475763)
    if(lod<2)f.pane(x,g+.3,1.7,2.53,.269,i+3,0x4b6168)
    if(lod)continue
    f.panel(x,g,.08,3,.29,0xaca499)
    f.panel(x,g+2.8,1.86,.1,.29,0xaca499)
    if(Math.abs(i)>1)continue
    markDoor(f,'door',x,g,{name:'Палац культури «Титан»'})
    for(const d of [-1,1])f.box(x+d*.16,g+.84,.05,.55,.36,.1,cream)
  }
  f.box(m,g+3.41,16,.47,2.1,2.14,slate,true)
  f.box(m,g+3.88,16.2,.12,2.17,2.21,cream,true)
  for(let i=0;i<stair.count;i++){
    const d=stair.landing+i*tread
    f.box(m,g-i*riser-1,stair.width,1,d,i?tread:d,stone)
    if(lod<2)f.panel(m,g-i*riser-.05,stair.width,.05,d+.015,0xbdb0a5)
  }
  // Raised stage at the southwest end, set back behind the glazed foyer.
  const top=g+20.6
  f.box(12,roof-.1,23,top-roof+.1,-2.1,22,plaster,true)
  f.box(12,top-.31,23.4,.31,-1.92,22.36,slate,true)
  f.box(12,roof+1.23,13.6,.27,-1.17,1,frame,true)
  if(!lod)for(let i=-2;i<=2;i++)f.box(12+i*2.17,roof+1.5,.1,2.08,-1.38,.75,frame)
  f.text('ТИТАН',12,roof+1.57,3.88,-1.3,0xba3e32)
}

export const place:Place={name:'titan-palace',buildings:[[palace,{shell({building:{p},ring,b,bottom,elevation,lod,cap}){
  if(p.length!==8||Math.abs(p[7][0]-2914.57)>.2)return false
  const front=new Face(p[7],p[6],b),[x,z]=inward(front,stair.center*front.length,0)
  const g=floorAboveStairToe(x,z,front.u,front.v,elevation,stair),roof=g+11.76
  cap(b,ring,roof,slate)
  for(let i=0;i<p.length;i++){
    const f=new Face(p[(i+1)%p.length],p[i],b),w=f.length
    f.panel(w/2,bottom,w,roof-bottom,0,plaster)
    f.box(w/2,roof-.19,w+.38,.19,.41,.45,frame)
    if(i===stair.edge){lobby(f,g,roof,bottom,lod);continue}
    if(i===5){
      // The glazed band turns towards the side street.
      for(let j=0;j<5;j++)glazing(f,5+j*4.48,g+4.3,4.33,roof-g-5.67,lod)
      continue
    }
    if(i===0||i===7)continue
    const bays=Math.floor(w/4.9)
    for(let j=0;j<bays;j++){
      const x=(j+.5)*w/bays
      for(const h of [4.19,7.49])glazing(f,x,g+h,2.46,1.94,lod)
    }
  }
  return true
}}]]}

import {Face,type Batches} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import type {Point} from '../../../types.ts'
import {cap} from '../../../roofline.ts'
import {domeCross,domeProfile,prism,turned,type Profile} from '../../../turnedForms.ts'
import {markDoor} from '../../../doorways.ts'
import {archedPane,blocksOf,strips,type Lod,type Strip} from './parts/blocks.ts'
import {cathedralRows} from './parts/annunciationBlocks.ts'
import {compass} from './parts/roofs.ts'
import {polygon,sides} from './parts/rings.ts'

const CREAM=0xe6d3ae,RED=0xa4452f,GREEN=0x3f5443,DARK=0x32323e,GOLD=0xd4af37,WHITE=0xefe6d2
const blocks=blocksOf([...cathedralRows,
  // The north annexe is on the map outline only, so it stays low and plain.
  [0,5,[27570.1,12696.7,27563.4,12697.1,27562.8,12688,27592.9,12686.1,27593.4,12695.3,27585.4,12695.8,27585.7,12700,27570.3,12700.4]]])
let walls:Strip[]|undefined
const DOME:Point=[27580,12717.4],BELFRY:Point=[27546.8,12719.8]
const drum=polygon(DOME,10,16,Math.PI/16)
const corners:Point[]=[[27566.4,12727.8],[27595.6,12725.4],[27564.6,12708.9],[27593.5,12706.7]]
const stairs:Point[]=[[27547.5,12731.1],[27545.2,12708.9]]

/** Cream brick with the thin red courses that cover the whole cathedral. */
function courses(f:Face,low:number,top:number,lod:Lod){
  const pitch=lod===2?1.7:.85,{length}=f
  f.panel(length/2,low,length,top-low,0,CREAM)
  for(let y=low+pitch*.6;y<top-.3;y+=pitch)f.panel(length/2,y,length,pitch*.36,.04,RED)
}

function row(f:Face,y:number,w:number,h:number,bay:number,lod:Lod){
  const n=Math.max(1,Math.floor((f.length-.4)/bay))
  for(let i=0;i<n;i++){
    const x=(i+.5)*f.length/n
    if(lod===2)f.panel(x,y,w,h,.08,0x4b5458)
    else archedPane(f,x,y,w,h,.09,[1,3,5][i%3],WHITE,lod)
  }
}

/** White cornice with a row of small corbels under it. */
function cornice(f:Face,top:number,lod:Lod,h=.7){
  if(lod===2)return
  f.box(f.length/2,top-h,f.length+.1,h,.35,.35,WHITE,true)
  if(lod)return
  const n=Math.floor(f.length/.9)
  for(let i=0;i<n;i++)f.box((i+.5)*f.length/n,top-h-.5,.4,.5,.25,.25,RED)
}

function wall(f:Face,s:Strip,y:number,bottom:number,lod:Lod){
  const {top}=s.block,low=s.from?y+s.from:bottom
  courses(f,low,y+s.to,lod)
  if(s.to>top-.01)cornice(f,y+s.to,lod)
  if(f.length<2.2)return
  if(s.from<2&&s.to>9)row(f,y+2.6,1.3,4.4,3.6,lod)
  if(top<15||s.to<17)return
  if(top>30&&s.from>17)row(f,y+s.to-6.6,top>45?1.5:1.7,4.6,top>45?6:4.2,lod)
  else if(s.from<11.5&&top<21)row(f,y+11.4,1.4,4.2,3.6,lod)
}

function turret(b:Batches,f:Face,c:Point,base:number,eave:number,cross:number,y:number,lod:Lod){
  const ring=polygon(c,3.6,8,Math.PI/8),axis:Point=[c[0]-f.x,c[1]-f.z]
  for(const s of sides(b,ring)){
    courses(s,y+base,y+eave,lod)
    row(s,y+eave-5.4,1.1,3.6,3,lod)
    cornice(s,y+eave,lod,.5)
  }
  turned(f,axis,[[4,y+eave],...domeProfile(3.7,y+eave+.15,2.9,lod===2?2:5)],lod===2?8:16,GREEN)
  turned(f,axis,[[.6,y+eave+2.7],[.5,y+eave+4],[.1,y+eave+4.5]],8,GREEN)
  domeCross(f,axis,y+eave+4.2,y+cross,lod===2?6:10,GOLD)
}

function crossing(b:Batches,f:Face,y:number,lod:Lod){
  const axis:Point=[DOME[0]-f.x,DOME[1]-f.z],seg=lod===2?12:lod?20:32
  cap(b,drum,y+37.5,GREEN)
  for(const s of sides(b,drum)){
    courses(s,y+23.9,y+37.5,lod)
    if(lod===2)s.panel(s.length/2,y+28,1.5,6,.08,0x4b5458)
    else{
      archedPane(s,s.length/2,y+28,1.5,6.2,.09,5,WHITE,lod)
      for(const x of [.35,s.length-.35])s.box(x,y+27.6,.45,6.2,.35,.35,WHITE)
      s.box(s.length/2,y+27.1,s.length,.5,.45,.45,WHITE,true)
    }
    cornice(s,y+37.5,lod,1)
  }
  const dome:Profile=domeProfile(9.9,y+37.6,10.6,lod===2?4:9,2.2)
  turned(f,axis,[[10.5,y+37.4],...dome],seg,GREEN,lod===2?0:.04)
  if(!lod)for(let i=0;i<16;i++){
    const a=2*Math.PI*i/16,c=Math.cos(a),s=Math.sin(a)
    for(let k=0;k+1<dome.length;k++){
      const [r,p]=dome[k],[q,t]=dome[k+1],at=(r:number,w:number,h:number):[number,number,number]=>[axis[0]+(r+.14)*c-w*s,h+.05,axis[1]+(r+.14)*s+w*c]
      f.poly(at(r,-.14,p),at(q,-.14,t),at(q,.14,t),at(r,.14,p),0x4d6552)
    }
  }
  const neck=y+48
  prism(f,axis,[[2.5,neck-.6],[2.5,neck+2.6],[2.9,neck+2.7],[2.2,neck+3.6],[.8,neck+4.6],[.3,neck+5.4]],8,0,GREEN)
  domeCross(f,axis,neck+5.2,y+59,lod===2?6:12,GOLD)
}

function spire(f:Face,y:number,lod:Lod){
  const axis:Point=[BELFRY[0]-f.x,BELFRY[1]-f.z]
  prism(f,axis,([[4.9,47.9],[4.9,48.3],[3.6,50.2],[2.7,52.6],[2.2,55.5],[2.4,55.8],[1.7,56.4],[1.5,60],[1.5,60.5],[1.15,65.4],[1.4,65.7],[.9,66.4],[.3,73.2]] as Profile).map(([r,h]):Profile[number]=>[r,y+h]),8,Math.PI/8,DARK)
  prism(f,axis,[[1.66,y+59.9],[1.66,y+60.7]],8,Math.PI/8,GOLD)
  domeCross(f,axis,y+73,y+80,lod===2?6:12,GOLD)
}

// Half-domes over the nested apses on the east side.
function apses(f:Face,y:number,lod:Lod){
  const seg=lod===2?10:20
  for(const [x,z,r,h,rise] of [[27602.3,12715.2,9.1,10,2.6],[27601.9,12715.3,5.9,17.5,3.4],[27591.2,12716.4,6.4,19.5,4.2]])
    turned(f,[x-f.x,z-f.z],[[r+.3,y+h],...domeProfile(r,y+h+.1,rise,lod===2?2:5)],seg,GREEN)
}

function portal(f:Face,y:number,lod:Lod){
  const x=f.length/2
  f.box(x,y-.4,7,8.4,.9,.9,CREAM,true)
  for(let k=0;k<9;k++)f.panel(x,y+.2+k*.85,7,.3,.94,RED)
  f.box(x,y+8,7.4,.5,1.2,1.2,WHITE,true)
  archedPane(f,x,y+.1,2.8,5.6,1,12,WHITE,lod)
  if(!lod)markDoor(f,'door',x,y+.1)
}

export const place:Place={name:'kharkiv-annunciation-cathedral',buildings:[
  [89527693,{shell({b,y,bottom,lod}){
    walls??=strips(blocks)
    for(const s of walls){
      const f=new Face(s.a,s.b,b)
      wall(f,s,y,bottom,lod)
      if(s.a[0]<27542&&f.v*f.v>.9&&f.length>11&&!s.from)portal(f,y,lod)
    }
    for(const {ring,top} of blocks)cap(b,ring,y+top,GREEN)
    const f=compass(b,DOME)
    crossing(b,f,y,lod)
    for(const c of corners)turret(b,f,c,9.9,28,37,y,lod)
    for(const c of stairs)turret(b,f,c,0,11,20,y,lod)
    apses(f,y,lod)
    spire(f,y,lod)
    return true
  }}],
]}

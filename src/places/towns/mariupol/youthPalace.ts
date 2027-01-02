import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import {prism,tangent,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {archedWindow,bays,dentils,stroke,type Lod} from './parts/openings.ts'
import {gable,hippedRoof} from './parts/roofs.ts'

// The former Continental hotel in its 2010 colours, from a street photograph of the corner.
const wall=0xa9c19e,trim=0xe9e8df,grey=0x9a9b96,olive=0xa3a273,shutter=0x6a5148,roof=0x8d9292
const floors=[5.7,10.3] as const

const curve=[[-1,0],[-.92,.42],[-.52,.68],[-.18,.84],[0,1.2],[.18,.84],[.52,.68],[.92,.42],[1,0]] as const
function onionHood(f:Face,x:number,y:number,r:number,d:number,lod:Lod){
  const points=lod===2?[curve[0],curve[4],curve[8]]:lod?[curve[0],curve[1],curve[4],curve[7],curve[8]]:curve
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[u,v]=points[i]
    stroke(f,x+a*r,y+b*r,x+u*r,y+v*r,.2,d+.1,trim)
    if(!lod)stroke(f,x+a*r*.6,y+b*r*.5,x+u*r*.6,y+v*r*.5,.12,d+.08,trim)
  }
}

function colonnette(f:Face,x:number,y:number,h:number,d:number,lod:Lod){
  if(lod){f.box(x,y,.24,h,d+.2,.2,trim);return}
  turned(f,[x,d+.1],[[.17,y],[.17,y+.25],[.1,y+.35],[.1,y+h*.3],[.17,y+h*.37],[.1,y+h*.44],[.1,y+h*.66],[.17,y+h*.73],[.1,y+h*.8],[.18,y+h-.15],[.18,y+h]],6,trim)
}

function window(f:Face,x:number,y:number,w:number,h:number,d:number,lod:Lod,idx:number){
  f.pane(x,y,w,h,d+.03,idx)
  for(const s of [-1,1])colonnette(f,x+s*(w/2+.2),y-.15,h+.35,d,lod)
  if(lod<2)f.box(x,y-.32,w+.9,.18,d+.24,.24,trim)
}

function upperFloors(f:Face,from:number,to:number,y:number,d:number,lod:Lod){
  const xs=bays(from,to,Math.max(1,Math.round((to-from)/2.55)))
  for(const [k,h] of floors.entries()){
    for(const [i,x] of xs.entries()){
      window(f,x,y+h,1.15,2.5,d,lod,(i+k)%3)
      if(k||i%3!==2)onionHood(f,x,y+h+2.72,.78,d,lod)
      // Stacked blocks between the bays read as the patterned piers.
      if(!lod&&i)for(let j=0;j<5;j++)f.box((xs[i-1]+x)/2,y+h+.05+j*.52,.34,.32,d+.1,.1,j%2?trim:wall)
    }
  }
  const m=(from+to)/2,w=to-from
  f.box(m,y+9.35,w,.2,d+.14,.14,trim)
  f.box(m,y+9.85,w,.14,d+.12,.12,trim)
  if(!lod)dentils(f,from,to,y+9.56,.22,d,.1,trim)
}

function cornices(f:Face,y:number,lod:Lod,from=0,to=f.length,d=0){
  const m=(from+to)/2,w=to-from
  f.box(m,y+4.45,w+.3,.3,d+.3,.3,trim)
  f.box(m,y+4.75,w+.1,.22,d+.18,.18,wall)
  f.box(m,y+14.5,w+.5,.24,d+.3,.3,trim)
  f.box(m,y+14.74,w+1,.3,d+.62,.7,trim)
  if(lod<2)dentils(f,from,to,y+14.14,.26,d,.18,trim)
}

function ground(f:Face,y:number,bottom:number,lod:Lod,c:number,shut:boolean){
  f.panel(f.length/2,bottom,f.length,y+4.5-bottom,.04,c)
  f.panel(f.length/2,bottom,f.length,y+.5-bottom,.1,0x77766f)
  const n=Math.round(f.length/3.1)
  for(const [i,x] of bays(0,f.length,n).entries()){
    if(shut){
      f.panel(x,y+(i===1?2.1:.75),1.65,i===1?1.7:3.05,.07,shutter)
      if(!lod)for(let j=0;j<9;j++)f.panel(x,y+(i===1?2.2:.9)+j*(i===1?.18:.33),1.6,.05,.085,0x553f38)
      if(i===1){f.panel(x,y+.1,1.3,1.9,.08,0x6a2e26);if(!lod)markDoor(f,'door',x,y+.1)}
    }else f.pane(x,y+1,1.35,2.6,.07,1)
    if(lod<2)for(const s of [-1,1])f.box(x+s*1.28,y+.5,.42,3.7,.2,.2,c)
  }
}

function corner(f:Face,y:number,bottom:number,lod:Lod){
  const x=f.length/2,w=5.2,d=.45
  f.panel(x,bottom,f.length,y+4.5-bottom,.04,grey)
  f.panel(x,bottom,2.3,y+3.75-bottom,.07,0x2f2b29)
  f.pane(x,y+.12,1.5,2.5,.1,12,0xb98a76)
  f.pane(x,y+2.72,1.5,.95,.1,2)
  if(!lod)markDoor(f,'door',x,y+.12)
  for(const s of [-1,1]){
    f.box(x+s*2.1,bottom,.95,y+4.45-bottom,.4,.4,grey)
    f.box(x+s*2.1,y+3.3,1.15,.22,.5,.5,0xb5b5b0)
    for(const h of floors)if(lod<2)for(let j=0;j<6;j++)f.box(x+s*2.25,y+h-.2+j*.55,.55,.36,d+.1,.1,j%2?trim:wall)
  }
  f.box(x,y+4.5,w,10.1,d,d+.1,wall)
  cornices(f,y,lod,x-w/2,x+w/2,d)
  for(const [k,h] of floors.entries()){
    window(f,x,y+h,1.35,2.6,d,lod,k)
    onionHood(f,x,y+h+2.8,k?.95:.85,d,lod)
  }
  const axis=[x,-1.75] as const,turn=Math.PI/8
  prism(f,axis,[[2.75,y+14.9],[2.75,y+15.5],[2.45,y+15.6],[2.45,y+17.2],[2.7,y+17.4],[2.9,y+17.9],[3.35,y+18.5],[3.35,y+18.75],[.15,y+19.4],[0,y+19.4]],8,turn,trim)
  prism(f,axis,[[3.36,y+18.76],[.16,y+19.42]],8,turn,roof)
  turned(f,axis,[[.1,y+19.3],[.16,y+19.6],[.04,y+19.8],[0,y+20.3]],6,trim)
  for(let k=0;k<8;k++){
    const r=2.45*Math.cos(Math.PI/8)
    const s=tangent(f,axis,r,k*Math.PI/4+Math.PI/2)
    s.panel(0,y+15.7,1.8,1.45,.03,wall)
    for(const u of [-.55,0,.55]){
      s.panel(u,y+15.75,.3,.62,.06,0x2b3330)
      if(!lod)onionHood(s,u,y+16.45,.24,0,1)
    }
  }
}

export const place:Place={name:'mariupolYouthPalace',buildings:[[253311577,{
  shell({building,b,ring,y,bottom,cap,lod}){
    const p=building.p
    if(p.length!==7)return false
    hippedRoof(b,ring,y+15,1.3,3,roof,cap)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),l=f.length
      const left=a===p[2],right=a===p[0]
      f.panel(l/2,bottom,l,y+15-bottom,0,wall)
      if(a===p[1]){corner(f,y,bottom,lod);continue}
      if(!left&&!right){
        // Yard sides are plain: no photograph shows them.
        f.panel(l/2,bottom,l,y+4.5-bottom,.04,grey)
        for(const x of bays(0,l,Math.max(1,Math.round(l/3.4))))for(const h of [1.2,...floors])f.pane(x,y+h,1.15,2.2,.05,1)
        f.box(l/2,y+14.74,l+.6,.3,.4,.5,trim)
        continue
      }
      ground(f,y,bottom,lod,left?grey:olive,right)
      cornices(f,y,lod)
      const wing=left?6.4:0
      upperFloors(f,wing+.3,l-.3,y,0,lod)
      for(const x of bays(wing,l,right?3:2))gable(f,x-1.5,x+1.5,y+15.04,y+16.2,.3,trim)
      if(!lod)for(const x of [l*.36+wing*.6,l-.35])f.box(x,y+.2,.13,14.5,.36,.12,0x3c403d)
      if(wing){
        f.box(wing/2,y+4.9,wing,9.7,.3,.3,wall)
        for(const x of bays(.5,wing-.5,3))archedWindow(f,x,y+6.1,1.25,6.3,.33,lod,{frame:trim,pane:2})
        gable(f,-.3,wing+.3,y+15.04,y+17.5,.4,trim)
        gable(f,.5,wing-.5,y+15.25,y+17.1,.45,wall)
        f.poly([wing+.3,y+15.04,-.05],[-.3,y+15.04,-.05],[wing/2,y+17.5,-.05],[wing/2,y+17.5,-.05],roof)
      }
    }
    return true
  },
}]]}

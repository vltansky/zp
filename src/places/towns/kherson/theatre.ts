import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {archway,leafColumn} from './parts/archway.ts'
import {axes,band,block,gable,hip,pediment,sides,type Lod,type Rect} from './parts/masses.ts'
import {arched,balustrade,door,sash} from './parts/openings.ts'

// Photographs of 2013-2019: off-white stone front, white dressings, pink granite base.
const stone=0xe0dac8,white=0xf2eee2,pink=0xb58f8b,deep=0xcfc6b0,roof=0x77756f,wood=0x5b3a28,step=0x857c74
const trim={trim:white}

const arches=[-10.1,-5.05,0,5.05,10.1],columns=[-7.6,-2.55,2.55,7.6]

function front(f:Face,bottom:number,g:number,lod:Lod){
  const m=f.length/2,base=g+1.7,spring=g+8.8,top=g+11.3,cornice=g+12.6,t=1.1,back=-5.2
  // Back wall of the loggia, its floor and ceiling.
  block(f,[1.6,2*m-1.6,back-.6,back],bottom,top,deep)
  block(f,[1.6,2*m-1.6,back,-.2],bottom,base,step)
  f.box(m,top-.3,2*m-3.2,.3,-t,-back-t,stone,true)
  for(const q of arches){
    const x=m+q,edge=Math.abs(q)>10
    if(Math.abs(q)<6)door(f,x,base,1.9,3.1,back,lod,wood)
    else sash(f,x,base+.6,1.6,2.5,back,lod,trim)
    arched(f,x,g+6.9,2,2,back,lod,{...trim,band:.3})
    const x0=edge&&q<0?x-2.2:x-2.525,x1=edge&&q>0?x+2.2:x+2.525
    archway(f,{x0,x1,x,r:1.85,spring,top,d:0,t},lod,stone,white)
    if(!lod)for(const s of [-1,1])f.box(x+s*2,spring-.28,.55,.28,.1,t+.2,white,true)
  }
  f.box(m,g+5.3,2*m-3.2,.3,back+1.9,1.9,white,true)
  balustrade(f,1.7,2*m-1.7,g+5.6,back+1.8,lod,white,1,8)
  for(const q of columns){
    const x=m+q
    f.box(x,bottom,1.45,spring-bottom,0,t,stone,true)
    f.box(x,bottom,1.9,base-bottom,3.05,4.2,pink,true)
    leafColumn(f,x,.75,base,top,.62,lod,white)
  }
  // The end piers lean inwards a little towards the top.
  for(const s of [-1,1]){
    const inner=m+s*12.3,foot=m+s*m,head=m+s*(m-.75),d=.7
    const [a,b,c,e]=s<0?[foot,inner,inner,head]:[inner,foot,head,inner]
    f.poly([a,base,d],[b,base,d],[c,top,d-.5],[e,top,d-.5],stone)
    if(s<0){
      f.poly([foot,base,-6],[foot,base,d],[head,top,d-.5],[head,top,-6],stone,.9)
      f.poly([inner,base,d],[inner,base,-t],[inner,top,-t],[inner,top,d-.5],stone,.88)
    }else{
      f.poly([foot,base,d],[foot,base,-6],[head,top,-6],[head,top,d-.5],stone,.9)
      f.poly([inner,base,-t],[inner,base,d],[inner,top,d-.5],[inner,top,-t],stone,.88)
    }
    f.box((inner+foot)/2,bottom,Math.abs(foot-inner)+.3,base-bottom,3.05,9,pink,true)
    f.box((inner+foot)/2,base,Math.abs(foot-inner)+.1,.35,d+.1,6.7,white,true)
  }
  // Five steps climb between the pink blocks.
  for(let k=0;k<5;k++)f.box(m,bottom,15.2,g+1.7*(k+1)/5-.02-bottom,2.9-k*.42,3.2-k*.42,step,true)
  block(f,[.75,2*m-.75,-6,.35],top,cornice-.2,stone)
  block(f,[.5,2*m-.5,-6,.55],top+.45,top+.62,white)
  const over=.9,rise=4.7
  pediment(f,-over,2*m+over,cornice,rise,1.5,2.2,white,white,.42)
  if(!lod)for(const y of [cornice-.28])for(let x=-.4;x<2*m+.4;x+=.62)f.box(x,y,.3,.28,1.1,.75,white)
  gable(f,[-over,2*m+over,-36,.9],cornice+.4,rise-.1,roof,stone)
}

function flanks(f:Face,bottom:number,g:number,lod:Lod){
  const r:Rect=[0,f.length,-35.9,-5.8],high=g+12.6
  block(f,r,bottom,high,stone)
  band(f,r,bottom,g+1.7-bottom,.15,pink)
  band(f,r,high-.1,.45,.6,white)
  for(const side of [sides(f,r)[1],sides(f,r)[3]])for(const x of axes(1,side.length-1,6)){
    sash(side,x,g+2.5,1.5,2.2,0,lod,{...trim,sill:true})
    arched(side,x,g+6.4,1.9,2.7,0,lod,{...trim,band:.3,sill:true})
    if(lod<2)side.box(x-2.34,g+1.7,.7,10.7,.18,.25,white)
  }
}

/** Auditorium and stage. No photograph of this part was found, so the walls stay plain. */
function rear(f:Face,bottom:number,g:number,lod:Lod){
  const r:Rect=[-4.4,35.2,-74.9,-35.8],high=g+12.6,stage:Rect=[4,26.8,-68,-50]
  block(f,r,bottom,high,stone)
  band(f,r,bottom,g+1.2-bottom,.12,pink)
  band(f,r,high-.4,.4,.45,white)
  hip(f,r,high,2.6,roof,9)
  block(f,stage,high,g+17.2,stone)
  band(f,stage,g+16.9,.35,.3,white)
  hip(f,stage,g+17.2,.8,roof)
  for(const [i,side] of sides(f,r).entries()){
    if(!i)continue
    for(const x of axes(1.5,side.length-1.5,i===2?6:7)){
      sash(side,x,g+2,1.5,2.1,0,lod,{...trim,sill:true})
      sash(side,x,g+6.4,1.5,2.6,0,lod,{...trim,sill:true})
    }
  }
}

export const place:Place={name:'kherson-kulish-theatre',buildings:[[203252619,{shell({building:{p},b,y,bottom,lod}){
  if(p.length!==8)return false
  const f=new Face(p[7],p[6],b)
  front(f,bottom,y,lod)
  flanks(f,bottom,y,lod)
  rear(f,bottom,y,lod)
  return true
}}]]}

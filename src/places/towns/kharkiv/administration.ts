import {Face,type Batches} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {column,inward} from '../../../classicalParts.ts'
import {blocksOf,drawBlocks,grid,strips,type Lod,type Skin,type Strip} from './parts/blocks.ts'

const OCHRE=0xd9b866,WHITE=0xf0e9d8,GREY=0x7c7a74
const skin:Skin={wall:OCHRE,trim:WHITE,roof:GREY,floor:4.3,bay:3.7,wide:1.7,high:2.5,sill:1.2,first:.6,parapet:1,cornice:.8,surround:true,glass:[1,3,5,7]}
const ring=[28448.94,11162.87,28500.34,11174.07,28496.86,11190.04,28455.81,11181.1,28453.55,11191.45,28465.29,11194.01,28462.06,11208.83,28451.3,11206.49,28448.74,11218.25,28489.6,11227.13,28485.65,11245.25,28433.44,11233.89]
const blocks=blocksOf([[0,28,ring]])
let walls:Strip[]|undefined
const BASE=4.7,CAPITAL=22.3

// State emblem on the central parapet, simplified to its strokes.
function trident(f:Face,x:number,y:number,d:number,h:number){
  const gold=0xd4af37,t=h*.11
  const bar=(x0:number,y0:number,x1:number,y1:number)=>{
    const l=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/l*t/2,ny=(x1-x0)/l*t/2
    f.poly([x+(x0-nx)*h,y+(y0-ny)*h,d],[x+(x1-nx)*h,y+(y1-ny)*h,d],[x+(x1+nx)*h,y+(y1+ny)*h,d],[x+(x0+nx)*h,y+(y0+ny)*h,d],gold)
  }
  bar(-.3,.2,.3,.2)
  for(const s of [-1,1]){if(s<0)bar(-.3,.95,-.3,.2);else bar(.3,.2,.3,.95);if(s<0)bar(-.3,.5,-.1,.36);else bar(.1,.36,.3,.5);if(s<0)bar(-.1,.36,-.06,.06);else bar(.06,.06,.1,.36)}
  bar(0,.02,0,1)
}

function flag(f:Face,x:number,y:number,d:number){
  f.box(x,y,.1,6,d,.1,0xd8d8d4,true)
  for(const [lo,col] of [[3.8,0xffd700],[4.8,0x0057b7]])for(const back of [false,true]){
    const v:[number,number,number][]=[[x,y+lo,d-.05],[x+3,y+lo,d-.05],[x+3,y+lo+1,d-.05],[x,y+lo+1,d-.05]]
    if(back)v.reverse()
    f.poly(v[0],v[1],v[2],v[3],col)
  }
}

function front(f:Face,b:Batches,y:number,bottom:number,lod:Lod){
  const n=17,step=f.length/n,l=step*1.5,r=f.length-l,wide=r-l
  f.panel(f.length/2,bottom,f.length,y+28-bottom,0,OCHRE)
  f.box(f.length/2,bottom,f.length+.3,y+BASE-.3-bottom,.75,.75,WHITE)
  f.box(f.length/2,y+BASE-.3,f.length+.5,.3,1,1,WHITE,true)
  for(let i=0;i<n;i++){
    const x=(i+.5)*step,door=i>6&&i<10
    if(lod===2)f.panel(x,y+1.3,1.7,2.3,.8,0x5d676c)
    else f.pane(x,door?y+.2:y+1.3,door?2.2:1.7,door?3.6:2.3,.8,door?12:1)
    for(let k=0;k<4;k++)if(lod===2)f.panel(x,y+BASE+.9+k*4.35,1.9,2.9,.05,0x5d676c)
    else{f.pane(x,y+BASE+.9+k*4.35,1.9,2.9,.05,[1,3,5,7][(i+k)%4]);if(!lod)f.box(x,y+BASE+.72+k*4.35,2.3,.18,.18,.18,WHITE)}
    if(lod<2)f.pane(x,y+24.3,1.5,1.7,1.35*(x>l&&x<r?1:.15)+.02,3)
  }
  for(let i=0;i<14;i++){
    const x=l+wide*(i+.5)/14
    column(b,inward(f,x,.95),y+BASE,y+CAPITAL-.8,.78,lod===2?6:lod?9:14,WHITE)
    f.box(x,y+CAPITAL-.8,1.9,.8,1.9,1.9,WHITE)
  }
  f.box(f.length/2,y+CAPITAL,wide+.6,28-CAPITAL,1.35,1.35,WHITE,true)
  f.box(f.length/2,y+CAPITAL+1.3,wide+.8,.25,1.5,1.5,WHITE)
  f.box(f.length/2,y+27.2,f.length+.4,.8,1.7,1.7,WHITE,true)
  f.box(f.length/2,y+28,step*5,2.4,1.2,1.4,WHITE,true)
  f.box(f.length/2,y+30.4,step*5+.5,.35,1.4,1.8,WHITE,true)
  if(lod===2)return
  trident(f,f.length/2,y+28.25,1.24,2)
  for(const s of [-1,1])flag(f,f.length/2+s*step*1.6,y+30.7,.6)
}

export const place:Place={name:'kharkiv-regional-administration',buildings:[
  [92407842,{shell({b,y,bottom,lod}){
    walls??=strips(blocks)
    drawBlocks(b,y,bottom,blocks,walls,skin,lod,(f,s)=>{
      if(s.a[0]<28450&&s.b[0]<28450&&f.length>50){front(f,b,y,bottom,lod);return true}
      grid(f,y,s.from,s.to,bottom,skin,lod)
      if(!lod)f.box(f.length/2,y+BASE-.3,f.length,.3,.2,.2,WHITE)
      return true
    })
    return true
  }}],
]}

import {inward} from '../../../classicalParts.ts'
import {markDoor} from '../../../doorways.ts'
import {Face,type Vertex} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {turned} from '../../../turnedForms.ts'
import {arch,archivolt,bays,edges,sash} from './parts/massing.ts'

// The central department store from a photo of July 2013. The advertising
// panels are left out, so the bays behind them repeat the visible ones.
const stone=0x8f8b82,trim=0xaba79c,roof=0x55524d,dark=0x3b4247,frame=0x5a5f62,steel=0xc4ccd0,yellow=0xe0b02c,figure=0xbdb9ae

type Lod=0|1|2

/** Shopfronts, a giant order with arched bays, and an attic of short pillars. */
function front(g:Face,y:number,lod:Lod){
  const n=Math.max(2,Math.round(g.length/6.4)),step=(g.length-2)/n
  for(const [i,x] of bays(1,g.length-1,n).entries()){
    g.panel(x,y+.5,step-1.5,4.7,.05,dark)
    if(lod<2){
      for(const s of [-1,1])g.pane(x+s*(step-1.7)/4,y+.55,(step-1.7)/2-.1,3.3,.08,(i*3+s+12)%12)
      g.box(x,y+3.9,step-1.5,.16,.2,.18,frame)
      if(lod===0&&i%4===2)markDoor(g,'door',x-(step-1.7)/4,y,{name:'ЦУМ'})
    }
    const w=step-2.3
    arch(g,x,y+7.1,w,7.7,.05,dark,lod===2?5:12)
    if(lod<2){
      archivolt(g,x,y+14.8-w/2,w/2,w/2+.35,.28,.28,trim,10)
      for(const s of [-1,0,1])for(const v of [0,2.9])g.pane(x+s*w/3,y+7.2+v,w/3-.14,2.7,.09,(i*5+s+v*2+14|0)%12)
      g.box(x,y+9.95,w,.35,.22,.2,frame)
    }
    for(const s of [-1,1])sash(g,x+s*step/4,y+17.5,step/4,2.1,.06,lod,i)
  }
  for(let i=0;i<=n;i++){
    const x=1+i*step
    if(lod===2)g.panel(x,y+6.5,1.3,8.8,.1,trim)
    else{
      // Engaged columns with a square foot and a plain spread capital.
      turned(g,[x,.15],[[.72,y+6.5],[.72,y+6.9],[.6,y+7.1],[.52,y+14],[.78,y+14.8],[.78,y+15.2]],lod===0?12:8,trim)
      g.box(x,y-.5,1.3,6.3,.32,.3,stone)
    }
    g.box(x,y+17,1,3.3,.3,.3,trim)
    if(lod<2&&i<n)g.box(x+step/2,y+17,.5,3.3,.3,.3,trim)
  }
  for(const [v,h,d] of [[5.7,.8,.45],[15.2,.7,.5],[15.9,.5,1.3],[20.3,.5,.7],[20.8,.5,1.2]])g.box(g.length/2,y+v,g.length+2*d,h,d,d,trim,true)
  if(lod===0)for(let x=.5;x<g.length;x+=1.1)for(const v of [15.55,20.45])g.box(x,y+v,.45,.35,v>16?1:1.1,.5,stone)
  // Seated figures on the main cornice, kept plain: no photo shows them closely.
  if(lod<2)for(let i=1;i<n;i+=2){
    const x=1+i*step
    g.box(x,y+16.4,1.15,.85,1.2,.9,figure);g.box(x,y+16.4,.7,1,1.28,.5,figure);g.box(x,y+17.2,.75,.3,1.25,.9,figure)
    turned(g,[x,.62],[[.34,y+17.3],[.4,y+18.1],[.42,y+18.4],[.14,y+18.62],[.12,y+18.72],[.2,y+18.9],[.2,y+19.05],[0,y+19.22]],8,figure)
    for(const s of [-1,1])g.box(x+s*.45,y+17.45,.2,.95,.85,.3,figure)
  }
}

export const place:Place={name:'dnipro-tsum',buildings:[[27830864,{replace({b,building:{p},elevation,lod,cap}){
  const y=Math.max(...p.map(q=>elevation(...q))),low=Math.min(...p.map(q=>elevation(...q)))-1,top=y+22
  for(const g of edges(b,p)){
    g.panel(g.length/2,low,g.length,top-low,0,stone)
    g.box(g.length/2,low,g.length+.3,y+.55-low,.16,.16,0x7e7a73)
    if(g.length>18)front(g,y,lod)
    else{
      for(const v of [15.9,20.8])g.box(g.length/2,y+v,g.length,.5,.5,.5,trim,true)
      if(g.length>8)for(const x of bays(.6,g.length-.6,Math.round(g.length/3)))for(const v of [1,7.5,11,17.5])sash(g,x,y+v,1.5,2.1,.06,lod,v)
    }
  }
  cap(b,p,top,roof)
  // Roof letters along the avenue, the second word larger, on an open frame.
  const f=new Face(p[8],p[7],b),sign=new Face(inward(f,0,-2.4),inward(f,f.length,-2.4),b)
  const words=[['ЦЕНТРАЛЬНИЙ',33,2.5],['УНІВЕРМАГ',55.5,4]] as const
  for(const [word,x,h] of words){
    sign.text(word,x,top+1.1,h,.1,steel,true)
    const w=word.length*h*.56
    if(lod<2)sign.box(x,top+.95,w,.1,-.05,.1,frame,true)
    for(const s of bays(x-w/2,x+w/2,lod===2?3:word.length))sign.box(s,top,.1,1.1,-.05,.1,frame,true)
  }
  const tri=(r:number):Vertex[]=>[-90,30,150].map(a=>[f.length-5+r*Math.cos((a+180)*Math.PI/180),top+2+r*Math.sin((a+180)*Math.PI/180),-2])
  const outer=tri(2.1),inner=tri(1.25)
  for(let i=0;i<3;i++){
    const j=(i+1)%3
    f.poly(outer[i],outer[j],inner[j],inner[i],yellow);f.poly(outer[j],outer[i],inner[i],inner[j],yellow)
  }
  return true
}}]]}

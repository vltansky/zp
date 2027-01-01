import {shopMark} from '../chains.ts'
import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {disc,entry,start,wing} from './scenery/chumachenkaAtb.ts'
import type {BuildingHooks,Place} from './place.ts'

const green=0x36563a,blue=0x173b74,frame=0xdedbd0,concrete=0xaea596
const store:BuildingHooks={facade({building:{p},ring,b,bottom,top,lod,elevation}){
  if(p.length!==4||ring[0]!==p[3])return false
  for(const [i,a] of ring.entries()){
    if(i===2)continue
    const f=new Face(a,ring[(i+1)%4],b),w=f.length,x=entry-start
    f.panel(w/2,bottom,w,top-bottom,0,concrete)
    f.box(w/2,top-.64,w,.64,.54,.56,frame,true)
    if(i)continue
    const grade=elevation(f.x+x*f.u,f.z+x*f.v)
    for(const [l,r] of [[.1,x-2.16],[x+2.16,w-.1]]){
      const n=Math.round((r-l)/2),step=(r-l)/n
      f.panel((l+r)/2,grade+.5,r-l,top-.64-grade-.5,.035,green)
      for(let k=0;k<n;k++){
        const c=l+(k+.5)*step
        f.panel(c,grade+.53,step-.07,.48,.054,blue)
        f.pane(c,grade+1.03,step-.07,top-grade-1.68,.056,5,0x355548)
        f.panel(c,grade+2.29,step-.06,.06,.071,green)
        if(!lod&&k%3===1)f.box(c,grade+.46,.075,top-grade-1.1,.17,.16,frame,true)
      }
    }
    f.panel(x,grade-.1,4.31,top-grade-.54,.09,frame)
    for(let j=0;j<4;j++)f.pane(x+1.04*(j-1.5),grade+.04,.96,top-grade-.86,.12,4,0x435047)
    if(!lod)markDoor(f,'shop',x,grade,{name:'АТБ'})
    for(const dx of [-2.65,2.65]){
      f.box(x+dx,top-1.7,1.2,.98,.32,.32,frame,true)
      if(!lod)for(let j=0;j<8;j++)f.panel(x+dx,top-1.63+j*.11,1.05,.046,.33,concrete)
    }
    // The lettering in the long blue strip cannot be read.
    f.panel(22-start,grade+2.45,9.15,.67,.19,blue)
    f.panel(disc-start,grade+2.11,1.48,1.48,.19,blue)
    shopMark(f,'atb',disc-start,grade+2.15,1.4,1.4,.21)
  }
  return true
}}

export const place:Place={name:'chumachenka-atb',buildings:[[wing,store]]}

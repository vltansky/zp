import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {archway} from './parts/archway.ts'
import {block,grown,sides,type Lod,type Rect} from './parts/masses.ts'

// Photographs of 2013-2018: weathered shell limestone, 7 m to the attic.
const stone=0xb8a683,light=0xc9ba98,worn=0x7d7562,iron=0x2b2926
const spring=2.6,radius=1.75,lintel=5.7

function front(f:Face,y:number,lod:Lod){
  const m=f.length/2
  for(const x of [.6,2.55,f.length-2.55,f.length-.6]){
    f.box(x,y+.75,.72,lintel-.75,.2,.3,light)
    f.box(x,y-.4,.95,1.15,.28,.4,worn)
    if(lod===2)continue
    f.box(x,y+lintel-.42,.94,.42,.3,.4,light)
  }
  if(lod===2)return
  for(const k of [-1,1])f.box(m+k*(radius+.2),y+spring-.28,.62,.28,.16,.3,light)
  f.box(m,y+spring+radius-.05,.5,.75,.26,.3,light)
  if(lod)return
  // Courses of the ashlar.
  for(const x of [1.58,f.length-1.58])for(let k=1;k<7;k++)f.panel(x,y+.55+k*.72,1.2,.035,.006,worn)
}

export const place:Place={name:'kherson-ochakiv-gate',buildings:[[320667764,{
  shell({building:{p},b,y,bottom,lod}){
    if(p.length<4)return false
    const f=new Face(p[0],p[3],b),l=f.length,depth=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),m=l/2
    const whole:Rect=[0,l,-depth,0]
    for(const r of [[0,m-radius,-depth,0],[m+radius,l,-depth,0]] as const)block(f,r,bottom,y+spring,stone)
    archway(f,{x0:0,x1:l,x:m,r:radius,spring:y+spring,top:y+lintel,d:0,t:depth},lod,stone,light)
    const walls=sides(f,whole)
    for(const s of [walls[1],walls[3]])s.panel(s.length/2,y+spring,s.length,lintel-spring,0,stone)
    front(walls[0],y,lod);front(walls[2],y,lod)
    block(f,grown(whole,.28),y+lintel,y+lintel+.35,light)
    block(f,grown(whole,.12),y+lintel+.35,y+lintel+.75,stone)
    block(f,grown(whole,.5),y+lintel+.75,y+lintel+1,light)
    block(f,grown(whole,-.1),y+lintel+1,y+7,stone)
    if(!lod){
      for(let x=m-radius+.17;x<m+radius;x+=.35){
        const h=spring+Math.sqrt(Math.max(0,radius**2-(x-m)**2))
        f.box(x,y+.05,.05,h-.1,-1.5,.05,iron,true)
      }
      for(const h of [.4,1.5,2.6])f.box(m,y+h,radius*2,.07,-1.48,.09,iron,true)
    }else f.panel(m,y,radius*2,spring+radius*.7,-1.5,iron)
    return true
  }
}]]}

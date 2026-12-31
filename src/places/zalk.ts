import {column,inward,rake} from '../classicalParts.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {axes,depth,edge,plinth,stepWidth,zalk} from './entrances/zalk.ts'

const wall=0x857768,stone=0x50463f,white=0xeee8d9,blue=0x94b7cf,bronze=0x60483a

// March 2016. Keep the stepped granite base bare. Its datum is the
// square's own grade, well below the mean level of the auditorium.
function pedestal(f:Face,y:number){
  const block=(h:number,w:number,t:number,c:number)=>f.box(f.length/2,y+h,w,t,plinth+w/2,w,c,true)
  for(let i=0;i<4;i++)block(i?i*.15:-.32,stepWidth-i*.46,i?.15:.47,i%2?0x804a3b:0x6b4034)
  block(.6,2.25,.18,0x573127)
  block(.78,1.94,.59,0x784137)
  block(1.37,2.04,.1,0x915c49)
  block(1.47,1.69,1.85,0x794436)
  block(3.32,1.85,.14,0x643628)
  block(3.46,2.08,.2,0x8b5041)
  block(3.66,1.84,.1,0x58352d)
}

export const place:Place={name:'zalk',buildings:[[zalk,{facade({building,b,ring,bottom,top,elevation,lod}){
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    const grade=(x:number,d=0)=>elevation(...inward(f,x,d))
    f.panel(m,bottom,w,top-bottom,0,wall)
    if(!lod&&w>7)for(let h=top-.94;h>bottom;h-=.63)f.panel(m,h,w,.022,.009,0x6b6055)
    f.box(m,top-.37,w+.18,.36,.22,.25,white)
    if(a!==building.p[edge+1]){
      if(a===building.p[1]||a===building.p[5]){
        const y=grade(m)
        f.box(m,y,2.05,3.24,.11,.14,white)
        f.panel(m,y,1.59,2.67,.13,0xc9bca9)
        f.panel(m,top-3.38,1.65,1.28,.04,white)
        rake(f,m-1.14,y+3.24,m,y+3.78,.18,.26,.28,white)
        rake(f,m,y+3.78,m+1.14,y+3.24,.18,.26,.28,white)
      }else if(w>10){
        const n=Math.floor(w/4.5)
        for(let k=0;k<n;k++){
          const x=(k+.5)*w/n
          f.panel(x,top-6.86,2.12,4.6,.035,white)
          f.pane(x,top-6.73,1.9,4.34,.063,k,0x858b89)
          if(!lod)f.panel(x,top-6.78,.085,4.49,.094,white)
        }
      }
      continue
    }
    pedestal(f,grade(m,plinth))
    const beam=top-1.48,lip=depth+1.04
    for(const u of axes){
      const x=m+u,y=grade(x,depth)
      f.box(x,y-.23,1.58,.57,depth+.79,1.58,stone,true)
      column(b,inward(f,x,depth),y+.33,beam-.48,.681,lod===2?8:16,blue)
      column(b,inward(f,x,depth),beam-.49,beam-.21,.78,12,white)
      f.box(x,beam-.21,1.72,.21,depth+.86,1.72,white,true)
    }
    for(let k=-2;k<=2;k++){
      const x=m+5.2*k,y=grade(x)-.11
      f.panel(x,y,2.35,2.97,.04,bronze)
      f.pane(x,y+.4,2.1,2.38,.062,k+2,0x6f756c)
      f.panel(x,y,.11,2.96,.09,white)
      f.panel(x,beam-3.15,1.8,2.26,.03,white)
      f.pane(x,beam-3.05,1.59,2.05,.068,k+2,0x70818a)
      for(const s of [-1,1])rake(f,x+(s-1)*.45,beam-.96+s*.31,x+(s+1)*.45,beam-.96-s*.31,.1,.14,.16,white)
    }
    f.box(m,beam,w,.98,lip,lip+.08,wall,true)
    for(const h of [beam,beam+.28,top-.5,top-.22])f.box(m,h,w+.36,.2,lip+.18,lip+.26,white,true)
    const rise=1.55
    f.poly([m-5.8,top-.16,lip],[m+5.8,top-.16,lip],[m+.01,top+rise,lip],[m-.01,top+rise,lip],stone)
    rake(f,m-5.8,top-.16,m,top+rise,.24,lip+.21,.55,white)
    rake(f,m,top+rise,m+5.8,top-.16,.24,lip+.21,.55,white)
  }
  return true
}}]]}

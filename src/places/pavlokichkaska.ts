import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

const frame=0x544b43,trim=0xa39f92

function pane(f:Face,x:number,y:number,w:number,h:number,n:number,i:number,lod:number){
  f.panel(x,y,w+.14,h+.13,.017,frame)
  f.pane(x,y+.065,w,h,.03,i,0x93a8ad)
  if(lod===2)return
  for(let j=1;j<n;j++)f.panel(x+w*(j/n-.5),y+.065,.065,h,.052,frame)
  f.panel(x,y+h*.78,w,.064,.053,frame)
  f.box(x,y-.06,w+.22,.07,.15,.16,trim)
}

// Five large bays towards the tracks, two narrow ones on the return.
// The two shop doors below follow the trade groups, not today's tenants.
export const place:Place={name:'pavlokichkaska',buildings:[[82513218,{facade({building,b,bottom,y,top,elevation,lod}){
  const p=building.p
  if(p.length!==8)return false
  for(const [k,a] of p.entries()){
    const f=new Face(p[(k+1)%p.length],a,b),w=f.length
    f.panel(w/2,bottom,w,y+.42-bottom,0,0x736e67,b.basement)
    f.panel(w/2,y+.42,w,top-y-.42,0,0xbab8af,b.brick)
    f.box(w/2,top-.13,w+.1,.13,.1,.12,frame)
    if(k===3){
      for(let j=0;j<5;j++){
        const x=w*(j+.5)/5
        pane(f,x,top-2.96,4.58,2.13,4,j,lod)
        const h=elevation(f.x+x*f.u-.2*f.v,f.z+x*f.v+.2*f.u)
        if(j===0||j===2){
          markDoor(f,'shop',x,h)
          f.box(x,h-.08,1.78,2.59,.11,.12,frame)
          for(const side of [-1,1]){
            pane(f,x+side*1.99,h+.45,2.03,1.97,2,j+2,lod)
            f.pane(x+side*.415,h+.25,.755,2.15,.13,4,0x92a3a6)
            if(!lod)f.box(x+side*.125,h+.88,.032,.36,.2,.08,trim)
          }
        }else pane(f,x,h+.45,5.98,1.97,5,j+3,lod)
        f.box(x,h+2.68,w/5,.47,.22,.235,trim)
      }
    }else if(k===2){
      for(const offset of [-1.63,1.63])pane(f,w/2+offset,top-2.96,2.14,1.9,2,4,lod)
    }else if(k===4||k===7){
      for(let j=0;j<3;j++)pane(f,w*(j+.5)/3,top-2.96,2.14,1.9,2,j+4,lod)
    }
  }
  return true
}}]]}

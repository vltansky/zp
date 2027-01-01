import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

const silver=0xb1b6b8,frame=0x3f5254,yellow=0xf3bf29

// Only the cashier is enclosed. The glass faces the pump islands, while
// the elevation visible from the avenue has grey cladding below a yellow rim.
const cashier:BuildingHooks={facade({building,b,ring,bottom,top,lod,elevation}){
  if(ring.length!==4||building.levels!==1)return false
  for(const [i,p] of ring.entries()){
    const f=new Face(p,ring[(i+1)%ring.length],b),w=f.length,x=w/2
    const h=elevation(f.x+f.u*x,f.z+f.v*x)
    f.panel(x,bottom,w,top-bottom,0,silver)
    f.panel(x,bottom,w,h+.25-bottom,.016,frame)
    if(!lod)for(let j=1.2;j<w;j+=1.2)f.panel(j,bottom,.032,top-bottom,.022,0x707777)
    f.box(x,top-1.26,w+.16,1.26,.14,.17,yellow,true)
    f.panel(x,top-1.39,w,.13,.056,frame)
    if(p!==building.p[2])continue
    f.panel(x,h-.3,w-.64,top-h-1.09,.07,frame)
    for(let j=0;j<10;j++){
      const step=(w-.7)/10,t=x+(j-4.5)*step
      f.pane(t,h+.08,step-.07,top-h-1.56,.09,4+j%3,0x8aa7a8)
      if(!lod&&Math.abs(j-4.5)<1)f.box(x+Math.sign(j-4.5)*.14,h+.84,.04,.59,.2,.11,silver)
    }
    f.panel(x,h+2.23,w-.7,.086,.14,frame)
    if(!lod)markDoor(f,'shop',x,h,{name:building.name,span:[-x+.35,x-.35]})
  }
  return true
}}

export const place:Place={name:'fuel-stations',buildings:[[379714256,cashier]]}

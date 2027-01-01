import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Keep the generated entrance stations along the walls. Only the window
// proportions and palette are taken from the photo, see docs/places/slavutychPool.md.
const entrances:Record<number,number[]>={
  3:[8.81,33.47],6:[15.15],9:[9.14,34.73],11:[6.13],16:[30.79],
}
const pink=0xf2b0ba,frame=0xd7dadb,glass=0x98b9cd

export const place:Place={name:'slavutychPool',buildings:[[109101370,{facade({building,b,ring,bottom,top,lod,elevation}){
  if(ring.length!==18)return false
  b.glass.residential=false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
    const edge=building.p.indexOf(a),hall=edge===9||edge===3
    f.panel(x,bottom,w,top-bottom,0,pink,b.stucco)
    const doors=entrances[edge]??[]
    for(const u of doors){
      const h=elevation(f.x+u*f.u,f.z+u*f.v)
      f.panel(u,h,3.1,3.1,.04,frame)
      f.pane(u,h,2.42,2.62,.08,12)
      if(!lod)markDoor(f,'door',u,h)
    }
    if(w<6)continue
    const n=Math.floor((w-2)/(hall?2.3:3.6)),step=(w-2)/n
    const height=hall?4.85:2.2,sill=top-1.25-height
    if(hall)f.panel(x,sill-.11,w-1.8,height+.22,.04,frame)
    for(let j=0;j<n;j++){
      const u=1+(j+.5)*step
      f.pane(u,sill,hall?step-.11:2,height,.09,2,glass)
      if(!lod&&doors.every(d=>Math.abs(d-u)>2.4)){
        const h=elevation(f.x+u*f.u,f.z+u*f.v)
        f.pane(u,h+1.65,1.5,hall?.68:1.8,.05,1,glass)
      }
    }
  }
  return true
}}]]}

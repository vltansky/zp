import {Face} from '../masonry.ts'
import {roofline} from '../roofline.ts'
import type {BuildingHooks,Place} from './place.ts'

// The long roofs flank the riding yard. Gates, stall pitch and finishes
// are estimates. See docs/places/khortytsia-stables.md.
const stable:BuildingHooks={facade({building,b,ring,bottom,top,elevation,lod}){
  if(building.type!=='stable'||ring.length!==4)return false
  roofline(b,building,ring,top,building.id===553319173?0xb5bec1:0x808e94)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,0xd9c8af,b.stucco)
    if(w<12){
      const y=elevation(f.x+f.u*w/2,f.z+f.v*w/2)
      f.panel(w/2,y-.12,3.4,top-y-.12,.04,0x40332b)
      for(const side of [-1,1])f.panel(w/2+side*.8,y-.06,1.54,top-y-.28,.06,0x835c41)
    }else{
      const n=Math.floor(w/3.5)
      for(let j=0;j<n;j++){
        const x=w*(j+.5)/n
        f.panel(x,top-1.39,1.15,.84,.04,0x40332b)
        if(!lod)f.panel(x,top-1.32,1.01,.7,.06,0x647070)
      }
    }
  }
  return true
}}

export const place:Place={name:'khortytsia-stables',buildings:[[553319173,stable],[553319177,stable]]}

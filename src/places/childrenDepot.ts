import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {depot} from './scenery/childrenDepot.ts'

export const place:Place={name:'children-railway',buildings:[[depot.id,{
  facade({building,ring,b,top,bottom,elevation,lod}){
    if(building.p.length!==4||building.levels!==1)return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,0xd7b89a,b.stucco)
      f.panel(w/2,top-.24,w,.24,.03,0x666569)
      if(a!==building.p[3])continue
      // Projected ends of the two depot leads, measured from the east corner.
      for(const x of [3.66,9.55]){
        const base=elevation(f.x+x*f.u,f.z+x*f.v)
        f.panel(x,base-.12,3.8,4.57,.05,0x454847)
        f.panel(x,base-.08,3.54,4.4,.07,0x727a78)
        if(!lod)f.panel(x,base,.05,4.32,.09,0x454847)
      }
    }
    return true
  }
}]]}

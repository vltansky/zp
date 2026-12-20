import {Face} from '../masonry.ts'
import {stalevarivHall} from '../stalevariv.ts'
import {visibleFronts} from '../storefronts.ts'
import type {Place} from './place.ts'

export const place:Place={name:'stalevariv-hall',buildings:[[194517341,{
  // Keep the generic roof. This hall owns every wall, including blank sides.
  facade:({b,building,ring,bottom,top,elevation,lod})=>{
    const fronts=visibleFronts(building)
    for(const [edge,a] of ring.entries()){
      const end=ring[(edge+1)%ring.length]
      if(Math.hypot(a[0]-end[0],a[1]-end[1])<.01)continue
      const f=new Face(a,end,b)
      const unit=fronts?.get(a)?.[0]
      const at=unit?.center??f.length/2
      stalevarivHall(f,bottom,top,unit,elevation(f.x+f.u*at,f.z+f.v*at),lod)
    }
    return true
  },
}]]}

import {insetRing} from '../shevchenkoPlan.ts'
import type {Place} from './place.ts'

// The bent street frontage and short courtyard return share a continuous
// ridge. The acute eastern corner needs a shorter overhang than hipRoof.
export const place:Place={name:'hetmanska',buildings:[[164433950,{
  facade:({b,building,ring,top,cap})=>{
    if(building.roof||ring.length!==10)return false
    const eaves=insetRing(ring,-.34),ridge=insetRing(ring,5.4)
    if(!eaves||!ridge)return false
    const peak=top+2.55,slate=0x807c75,mesh=b.plain
    for(const [i,[x,z]] of eaves.entries()){
      const j=(i+1)%ring.length,start=mesh.positions.length/3
      const [u,v]=eaves[j],[a,c]=ridge[j],[d,e]=ridge[i]
      mesh.vertex(x,top-.06,z,slate,0,0)
      mesh.vertex(u,top-.06,v,slate,0,0)
      mesh.vertex(a,peak,c,slate,0,0)
      mesh.vertex(d,peak,e,slate,0,0)
      mesh.indices.push(start,start+1,start+2,start,start+2,start+3)
    }
    cap(b,ridge,peak,slate)
    return false // retain the standard walls, windows and doors
  },
}]]}

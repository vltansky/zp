import {hangar,hangarId,hangarLocal,inHangar,theatreId} from '../../khortytsia/plans/horseTheatre.ts'
import type {Building,Elevation} from '../../types.ts'
import type {EntrancePlace,Interior} from '../place.ts'

// The outline is ground, not a wall. Fences and huts block through the
// barriers in the plan, and so do the hangar walls and hulls.
const yard=():Interior=>({floor:()=>undefined,ceiling:()=>undefined,blocked:()=>false})

export const hangarFloor=(height:Elevation)=>height(...inHangar(0,0))+.06
function hall(_:Building,height:Elevation):Interior{
  const y=hangarFloor(height),{length,width,eave}=hangar
  const within=(x:number,z:number,r:number)=>{
    const [s,t]=hangarLocal(x,z)
    return s>-r&&s<length+r&&Math.abs(t)<width/2+r
  }
  const h=width/2
  return {
    shelters:[{corners:[inHangar(0,-h),inHangar(length,-h),inHangar(length,h),inHangar(0,h)],
      floor:y,roof:y+eave-.12,slope:(hangar.ridge-eave+.12)/(h+.35)}],
    floor:(x,z)=>within(x,z,0)?y:undefined,
    ceiling:(x,z)=>within(x,z,0)?y+eave-.5:undefined,
    // The slab stands above the falling ground, so cars stay outside.
    blocked:(x,z,r)=>r>.8&&within(x,z,r)
  }
}
export const place:EntrancePlace={name:'khortytsia-horse-theatre',interiors:[[theatreId,yard],[hangarId,hall]]}

import type {Barrier} from '../../khortytsia/plan.ts'
import type {Point} from '../../types.ts'

// The only measured crown here. The tourism pin is six metres east.
export const pear:Point=[1572.25,2304.25]
export const pearRegion={id:'tarasova-hrusha',points:[pear],margin:16} as const
export const railHeight=1.2
const [x,z]=pear
export const corners:Point[]=[[x-4,z-4],[x+4,z-4],[x+4,z+4],[x-4,z+4]]

export function pearBarriers(line:Barrier){
  line(pear,pear,.63)
  corners.forEach((a,i)=>line(a,corners[(i+1)%4],.05,railHeight))
}

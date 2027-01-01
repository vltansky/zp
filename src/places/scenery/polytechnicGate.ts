import type {Point} from '../../types.ts'
import type {CampusPlan} from '../../institutionPlan.ts'

export const polytechnicCampus='w113443172'

// University building 242350182, edge 37. Keep the paved fan centred on
// its three doors. The 2016 view shows the fence ending beyond both cheeks.
export function polytechnicGate(plan:CampusPlan){
  const u=.63691,v=.77094
  const at=(along:number,out:number):Point=>[5532.11+u*along-v*out,3603.015+v*along+u*out]
  plan.courts.push([at(-13,6),at(13,6),at(24,24),at(-24,24)])
  return (x:number,z:number)=>{
    const d=(5532.11-x)*v+(z-3603.015)*u
    return d>17&&d<22&&Math.abs((x-5532.11)*u+(z-3603.015)*v)<24
  }
}

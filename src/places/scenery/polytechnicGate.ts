import type {Point} from '../../types.ts'
import type {CampusPlan} from '../../institutionPlan.ts'

export function universityGate(id:string,plan:CampusPlan){
  if(id==='w113443172')return polytechnicGate(plan)
  if(id!=='w797688261')return
  // Zhukovskoho 66. The walk from the centre of the pediment reaches
  // the sidewalk without a fence across the doorway (2016 panorama).
  const u=.75994,v=-.64999
  const at=(s:number,d:number):Point=>[5492.105+s*u-d*v,3440.33+s*v+d*u]
  plan.courts.push([at(-3,0),at(3,0),at(4,9),at(-4,9)])
  return (x:number,z:number)=>{
    const dx=x-5492.105,dz=z-3440.33
    return Math.abs(dx*u+dz*v)<4&&Math.abs(dz*u-dx*v-4.8)<2
  }
}

// University building 242350182, edge 37. Keep the paved fan centred on
// its three doors. The 2016 view shows the fence ending beyond both cheeks.
function polytechnicGate(plan:CampusPlan){
  const u=.63691,v=.77094
  const at=(along:number,out:number):Point=>[5532.11+u*along-v*out,3603.015+v*along+u*out]
  plan.courts.push([at(-13,6),at(13,6),at(24,24),at(-24,24)])
  return (x:number,z:number)=>{
    const d=(5532.11-x)*v+(z-3603.015)*u
    return d>17&&d<22&&Math.abs((x-5532.11)*u+(z-3603.015)*v)<24
  }
}

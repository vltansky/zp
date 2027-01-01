import type {Front} from '../../institutionPlan.ts'
import type {Building,Campus} from '../../types.ts'

export const school110=112565559,hospital7=214150917

// The school entrance is recessed between the stair and the six-bay wing.
// At the hospital the front building is smaller than the ward behind it.
// Both face the street to the south. See docs/places/pisky.md.
export function piskyEntry(c:Campus,members:{b:Building}[]){
  const school=c.id==='w112565567'
  if(!school&&c.id!=='w214150911')return
  const building=members.find(({b})=>b.id===(school?school110:hospital7))?.b
  if(!building||building.p.length!==(school?29:4))return
  const a=building.p[school?18:0],b=building.p[school?17:3]
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  const at=school?length/2:24.7
  const front:Front={a,b,at,width:school?6:9,out:school?1.6:1.8,
    door:[a[0]+at*dx/length,a[1]+at*dz/length],normal:[-dz/length,dx/length]}
  return {building,front}
}

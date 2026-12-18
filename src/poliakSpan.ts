import type {City,Point,Road} from './types.ts'

// OSM gives four ways for one crossing. The sidewalk ways do not share
// the road's end cuts, and the north one projects into the carriageway.
// Use the mean of each pair of opposing motor lanes as the longitudinal datum.
const roads=new Set([29498246,36826478])
const walks=new Set([722329369,1442414636])
export const onPoliakSpan=(r:Road)=>!!r.bridge&&(roads.has(r.id)||walks.has(r.id))
export const hasPoliakSpan=(c:City)=>c.roads.some(r=>r.bridge&&roads.has(r.id))
const west:Point=[-15.565,-554.335],east:Point=[36.06,-512.9]
const dx=east[0]-west[0],dz=east[1]-west[1]
const spanLength=Math.hypot(dx,dz)
const u=dx/spanLength,v=dz/spanLength
export const spanYaw=-Math.atan2(v,u)
export const footEdge=10.96,railEdge=14.82
export const spanWest=-5.16,spanEast=72.35

export function spanPoint(s:number,t:number):Point{
  return [west[0]+s*u-t*v,west[1]+s*v+t*u]
}

function spanLocation(x:number,z:number):Point{
  x-=west[0];z-=west[1]
  return [x*u+z*v,z*u-x*v]
}

// The pink stone plinths project beyond the two ends. The detached sphere
// always faces away from the bridge. Share the signs with the collision map.
export const pierSites=[spanWest,spanEast].flatMap((s,i)=>[-railEdge,railEdge].map(t=>({s,t,sign:i?1:-1})))

function ramp(t:number){
  t=Math.max(0,Math.min(t,1))
  return t*t*(3-2*t)
}
export function spanRise(s:number,t:number){
  const approach=ramp(Math.min(s-spanWest+2.8,spanEast+2.8-s)/6.8)
  return (.208+.149*ramp((Math.abs(t)-footEdge+.035)/.094))*approach
}
export function spanFloor(x:number,z:number,base:number){
  if(x< -36||x>57||z< -577||z> -491)return
  const [s,t]=spanLocation(x,z)
  if(s<spanWest-2.8||s>spanEast+2.8||Math.abs(t)>railEdge+.23)return
  return base+spanRise(s,t)
}

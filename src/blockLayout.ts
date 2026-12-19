import {damArrival} from './damba.ts'
import type {Point,Place} from './types.ts'

// Local frame of the light service building visible through the school passage.
// The small roof aligns with the K footprint on the city plan. Its doors and
// the spacing of the two containers are estimated, separately from OSM bins.
// Record 1890 locates a six square metre kiosk. Register the marker
// relative to the closest corner on the 1:2000 plan, not the raw OSM origin.
export const kiosk:Point=[-1.06,-178.65]
export const boothWidth=3,boothDepth=2
export const serviceOrigin:Point=[-30.68,-123.97]
export const serviceWidth=6.16,serviceDepth=5.72
export const binCenters:[u:number,d:number][]=[[.08,2.34],[1.58,2.23]]
export const gateSide=(u:number,d:number):Point=>[serviceOrigin[0]+.624*u+.781*d,serviceOrigin[1]-.781*u+.624*d]
export const leftApproach:Point[]=[[-4.9,-185.96],[-9.1,-180.5],[-13.2,-175.1],[-16.9,-170.6],[-14.61,-167.63],[-8.89,-163]]
export const apron:Point[]=[gateSide(-2.8,-.21),gateSide(3.32,-.21),gateSide(3.32,4.73),gateSide(-2.8,4.26)]

export function yardClearance(x:number,z:number,margin:number){
  const a=x-serviceOrigin[0],b=z-serviceOrigin[1],u=.624*a-.781*b,d=.781*a+.624*b
  if(Math.abs(u)<3.34+margin&&d> -serviceDepth-margin&&d<4.34+margin)return false
  const h=x-kiosk[0],k=z-kiosk[1]
  return Math.abs(.783*h+.623*k)>1.98+margin||Math.abs(.623*h-.783*k)>1.78+margin
}

// The map pin looks across the square at both lanterns. The archival
// photograph deliberately keeps the reverse view toward the distant spire.
export const square={x:69,z:-478,yaw:2.255,pitch:.144,fov:38}
export const second={x:-.9,z:-153.05,yaw:1.98,pitch:.184,fov:57}
export function destination(p:Place):Place{
  if(p.id==='damba'){
    const {x,z,yaw}=damArrival
    return {...p,p:[x,z],target:[x+500*Math.sin(yaw),z-500*Math.cos(yaw)],note:'Вознесенівський узвіз над вулицею Перемоги та р. Капустянкою. Відмітки висот узято з міського плану 1:2000.'}
  }
  if(p.id!=='april')return p
  const {x,z,yaw}=square
  return {...p,p:[x,z],target:[x+100*Math.sin(yaw),z-100*Math.cos(yaw)]}
}

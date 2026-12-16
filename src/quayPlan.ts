import type {Point} from './types.ts'
export type Pier={id:number;p:Point[];line?:boolean}
export type BeachSite={p:Point;kind:'cabin'|'shade';angle:number;tiles?:[Point,Point]}
export type Shore={piers:Pier[];furniture:BeachSite[]}

export const landingID=215066813
// The opening coincides with the mapped shoreline. Extend its slab onto
// the path without changing the surveyed perimeter or the vehicle exclusion.
export const landingApron:Point[]=[[-824.19,1384.6],[-820.8,1388.39],[-816.92,1384.93],[-820.31,1381.14]]
// A 12 cm rise over the last 5.2 m clears the sloping path under the
// centre of the slab. Use one plane for its visual and walkable surfaces.
export function apronHeight(x:number,z:number){
  const [a,b,,e]=landingApron
  const dx=b[0]-a[0],dz=b[1]-a[1]
  return 16.72+.12*((x-a[0])*dz-(z-a[1])*dx)/((e[0]-a[0])*dz-(e[1]-a[1])*dx)
}
export const marker:Point=[-806,1468.5]
export const deckAngle=Math.atan2(53.71,67.01)
export const edgeLamps:Point[]=[[-845.44,1437.76],[-830.62,1449.66],[-817.35,1460.28]]
export function pierY(pier:Pier,ground:number){
  // The T is a rigid slab over the sloping DEM. Shallow pontoons
  // elsewhere follow the local water grade to avoid buried landings.
  return pier.id===landingID?16.72:ground+(pier.line?.31:.47)
}

export function beachObstacle(s:BeachSite,x:number,z:number,r:number){
  const dx=x-s.p[0],dz=z-s.p[1]
  if(s.kind==='shade')return dx*dx+dz*dz<(r+.06)**2
  const u=dx*Math.cos(s.angle)+dz*Math.sin(s.angle)
  const v=dz*Math.cos(s.angle)-dx*Math.sin(s.angle)
  return Math.abs(u)<1.8+r&&Math.abs(v)<.75+r||Math.hypot(u+2.16,v-.47)<r+.24
}

export const moorings:Point[]=[-4.3,-9.75].map(a=>[
  marker[0]+Math.cos(deckAngle)*a-Math.sin(deckAngle)*3.31,
  marker[1]+Math.sin(deckAngle)*a+Math.cos(deckAngle)*3.31
])

// Locate the opening by its midpoint on the access path. The order and
// starting vertex of a closed OSM way can change between imports.
export function landingGap(a:Point,b:Point){
  return Math.hypot((a[0]+b[0])/2+822.495,(a[1]+b[1])/2-1386.495)<.65
}

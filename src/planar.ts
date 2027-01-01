import type {Area,Building,Point,Road} from './types.ts'

// Pure planar math, road predicates and polygon/segment queries, shared by
// leaf modules without importing World and its city-plan builders in geography.ts.
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export const distance=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1])
export function random(seed:number) {
  // Same tile, same street furniture even after eviction or teleportation.
  let a=(seed|0)^0x92d68ca2
  return ()=>{a^=a<<13;a^=a>>>17;a^=a<<5;return (a>>>0)/4294967296}
}
export function nearest(x:number,z:number,a:Point,b:Point):Point {
  const dx=b[0]-a[0],dz=b[1]-a[1]
  const u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1)
  return [a[0]+dx*u,a[1]+dz*u]
}
export function distSegSq(x:number,z:number,a:Point,b:Point){
  const ax=a[0],az=a[1],dx=b[0]-ax,dz=b[1]-az
  const u=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1)
  const ox=x-ax-dx*u,oz=z-az-dz*u
  return ox*ox+oz*oz
}
// distance([x,z],nearest(x,z,a,b))<limit without the root in the clear cases.
// Close to the limit it asks the same question the same way.
export function within(x:number,z:number,a:Point,b:Point,limit:number){
  if(limit<=0)return false
  const ax=a[0],az=a[1],dx=b[0]-ax,dz=b[1]-az
  const u=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1)
  const ox=ax+dx*u-x,oz=az+dz*u-z,d=ox*ox+oz*oz,l=limit*limit
  return d<l*.999999||d<l*1.000001&&Math.hypot(ox,oz)<limit
}
export function inside(x:number,z:number,ps:Point[]) {
  let yes=false
  for(let i=0,j=ps.length-1;i<ps.length;j=i++){
    const a=ps[i],b=ps[j],ax=a[0],az=a[1],bx=b[0],bz=b[1]
    if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
  }
  return yes
}
// A flat roof somebody can stand on.
export type Deck={b:Building;y:number}
// Inside a footprint, at least r from its edge.
export function onDeck(b:Building,x:number,z:number,r:number){
  if(!inside(x,z,b.p))return false
  const p=b.p,r2=r>0?r*r:-1
  for(let i=0,j=p.length-1;i<p.length;j=i++)if(distSegSq(x,z,p[i],p[j])<r2)return false
  return true
}
// Each World indexes immutable water rings for collisions. Reuse that exact
// predicate for placement without applying the bridge exceptions in wet().
export const waterRings=new WeakMap<Area,(x:number,z:number)=>boolean>()
export function inArea(x:number,z:number,a:Area) {
  if(a.type==='water'){
    const hit=waterRings.get(a)
    if(hit)return hit(x,z)
  }
  if(!inside(x,z,a.p))return false
  const holes=a.holes
  if(holes)for(let i=0;i<holes.length;i++)if(inside(x,z,holes[i]))return false
  return true
}
const isPath=(r:Road)=>{
  const t=r.type
  return t==='footway'||t==='pedestrian'||t==='path'||t==='cycleway'||t==='steps'||t==='track'||t==='bridleway'
}
export const isRail=(r:Road)=>r.type==='tram'||r.type==='rail'
export const isDrive=(r:Road)=>!isRail(r)&&!isPath(r)
/** A yard drive or a lane across an open lot: no kerb, pavement or road lines. */
export const kerbless=(r:Road)=>r.type==='service'||!!r.open

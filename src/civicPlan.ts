import {inside} from './geography.ts'
import type {Area,Point} from './types.ts'

// The shop windows, the gallery and the crossing share one paved
// forecourt in the 2015 views. Keep the same bounds for grass and paving.
const tx=1540.47,tz=765.5,axis=Math.atan2(76.25,94.95),cos=Math.cos(axis),sin=Math.sin(axis)
export const mallCourt:Point[]=[[-7,-.7],[120,-.7],[120,34],[-7,34]].map(([u,v])=>[tx+cos*u+sin*v,tz+sin*u-cos*v])
// The path bends at the grass island. Leave the three mapped conifers
// on the lawn while connecting the cinema to both pavement ends.
export const cinemaCourt:Point[]=[[2331,1239],[2387,1284],[2379,1294],[2358,1290],
  [2343,1280],[2326,1282],[2338,1265],[2315,1246],[2320,1239]]
// The library has an axial paved approach with planted strips on either side.
export const libraryCourt:Point[]=[[-13,-1],[13,-1],[13,36],[23,36],[23,48],
  [13,48],[13,54],[-13,54]].map(([u,v])=>[4237.62+.636*u-.772*v,2658.48+.772*u+.636*v])
function mall(x:number,z:number){
  const u=(x-tx)*cos+(z-tz)*sin,v=(x-tx)*sin-(z-tz)*cos
  return u>=-7&&u<=120&&v>=-.7&&v<=34
}

// Approximate the apron between the museum return and the path up
// the mound. Both terrain paint and grass suppression use this ring.
export const museumCourt:Point[]=[[-2901,-1151],[-2909,-1181],[-2893,-1185],
  [-2880,-1187],[-2862,-1160],[-2866,-1159]]

// The uphill wing has a shallower roof band. Keep the sill above
// local grade, reducing the opening as it approaches the parapet.
export function museumWindow(grade:number,top:number){
  const base=grade+.49
  return {base,height:Math.min(1.38,top-.97-base)}
}

export const circusId=112599984,festivalId=2852676

// Squares mapped without a surface that a 2016 street panorama shows in old
// patched asphalt. One point inside each mapped ring.
const asphaltSquares:Point[]=[[1840,520],[1865,440]]
export function asphaltSquare(a:Area){
  return a.type==='pedestrian'&&!a.surface&&asphaltSquares.some(([x,z])=>inside(x,z,a.p))
}

// Local coordinates along each front and out into the open forecourt.
// Keep the trees along the sides and the sidewalk across the avenue.
export function frontCourt(x:number,z:number){
  if(mall(x,z))return true
  const a=x-1891,b=z-432.75,d=.771*b-.636*a
  if(d> -3&&d<77&&Math.abs(.771*a+.636*b)<33)return true
  const u=x-2265.835,v=z-1170.165,t=.777*v-.629*u
  return t> -2&&t<114&&Math.abs(.777*u+.629*v)<48
}

// Shared with the two entrance meshes. The surface model slopes towards
// the avenue, so the landing height is relative to the facade midpoint.
export const councilAccess={door:22.5,half:8,start:4,landing:2.1,tread:.39,count:6,rise:.55}
export function councilGround(x:number,z:number,base:number,height:(x:number,z:number)=>number){
  const a=x-2265.835,b=z-1170.165
  if(Math.abs(a)>29||Math.abs(b)>25)return base
  const length=Math.hypot(79.65,64.43)
  const u=Math.abs((a*79.65+b*64.43)/length),v=(b*79.65-a*64.43)/length
  const {door,half,start,landing,tread,count,rise}=councilAccess
  if(v<0||v>landing+tread*count||u<start||u>door+half)return base
  if(u<door-half&&v>landing)return base
  const top=height(2265.835,1170.165)+rise
  const blend=u<door-half?(u-start)/(door-half-start):1-Math.max(0,v-landing)/(tread*count)
  return base+Math.max(0,top-base)*blend
}

// Physical footprints stay resident when the visible flower meshes stream out.
export const planterCenters=[-47,38]
export function planterBlocked(x:number,z:number,radius:number){
  const a=x-2265.835,b=z-1170.165
  if(Math.abs(a)>75||Math.abs(b)>77)return false
  const u=.777*a+.629*b,v=.777*b-.629*a
  if(Math.abs(v-37)>3.61+radius)return false
  return planterCenters.some(offset=>Math.abs(u-offset)<6.11+radius)
}

import type {Elevation} from './types.ts'

// Local coordinates follow the avenue wall from vertex 2 to 1 at Sobornyi 167.
// The mesh and pedestrian ground share a level landing across the slope.
export const mayak={id:52501585,center:46.8,half:7.3,landing:1.22,tread:.3,count:8,rise:.18}
const length=Math.hypot(74.53,63.44),u=-74.53/length,v=-63.44/length
const cx=458.22+mayak.center*u,cz=-129.64+mayak.center*v
export const threshold=(height:Elevation)=>height(cx,cz)+.82
export function mayakGround(x:number,z:number,base:number,height:Elevation){
  const dx=x-cx,dz=z-cz
  if(Math.abs(dx)>10||Math.abs(dz)>10)return base
  const d=dz*u-dx*v
  if(Math.abs(dx*u+dz*v)>mayak.half||d<0||d>mayak.landing+mayak.tread*mayak.count)return base
  // A continuous ramp across the nosings keeps the walking camera steady.
  return Math.max(base,threshold(height)-Math.max(0,d-mayak.landing)*mayak.rise/mayak.tread)
}

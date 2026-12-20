import type {Face} from './masonry.ts'
import type {Point} from './types.ts'

// Test the structural ridge against the surveyed walls and the skirt against
// the designed eave envelope. A square corner projects by at most √2 × eave.
// Comparisons are positive so a NaN never passes the centimetre tolerance.
export function roofBounds(ring:Point[]){
  let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity
  for(const [x,z] of ring){
    left=Math.min(left,x);right=Math.max(right,x)
    near=Math.min(near,z);far=Math.max(far,z)
  }
  return (x:number,z:number)=>Math.max(left-x,x-right,near-z,z-far)
}

// Only the four corners and the ridge endpoints are distinct. Shorten the
// eave first on a slightly skew survey. If even a flush roof would overshoot
// the permitted envelope, leave the flat cap and omit its chimneys too.
export function fittedEave(ring:Point[],f:Face,depth:number,hip:number,eave:number){
  const {x,z,u,v,length}=f
  if(!(depth>0&&length>0&&hip>=0&&hip<=length/2))return
  const outside=roofBounds(ring)
  const excess=(s:number,t:number)=>outside(x+s*u+t*v,z+s*v-t*u)
  if(!(Math.max(excess(hip,depth/2),excess(length-hip,depth/2))<=.01))return
  const corners=Math.max(excess(0,0),excess(length,0),excess(0,depth),excess(length,depth))
  // Expanding both local axes adds exactly this amount along either world axis.
  const available=(Math.SQRT2*eave+.01-corners)/(Math.abs(u)+Math.abs(v))
  if(available>=0)return Math.min(eave,available)
}

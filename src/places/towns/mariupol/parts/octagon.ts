import {Face,type Batches} from '../../../../masonry.ts'
import {tangent,type Axis} from '../../../../turnedForms.ts'
import type {Point} from '../../../../types.ts'

export const apothem=Math.cos(Math.PI/8)

/** A frame on the centre of a mapped regular octagon. `side(k,r)` is the wall plane of
 * side k for a corner radius r, with its zero in the middle of the side. */
export function octagon(p:readonly Point[],b:Batches){
  const x=p.reduce((s,q)=>s+q[0],0)/p.length,z=p.reduce((s,q)=>s+q[1],0)/p.length
  const radius=Math.hypot(p[0][0]-x,p[0][1]-z),turn=Math.atan2(p[0][1]-z,p[0][0]-x)
  const frame=new Face([x,z],[x+1,z],b),axis:Axis=[0,0]
  const middle=(k:number)=>turn+Math.PI/8+k*Math.PI/4
  /** The side whose outward direction is closest to a world direction. */
  const towards=(dx:number,dz:number)=>{
    const score=(k:number)=>Math.cos(middle(k))*dx+Math.sin(middle(k))*dz
    return [0,1,2,3,4,5,6,7].reduce((best,k)=>score(k)>score(best)?k:best,0)
  }
  return {frame,axis,radius,turn,middle,towards,side:(k:number,r:number)=>tangent(frame,axis,r*apothem,middle(k))}
}
/** Length of one side for a corner radius. */
export const sideOf=(r:number)=>2*r*Math.sin(Math.PI/8)

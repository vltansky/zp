import {Face} from './masonry.ts'
import type {Point} from './types.ts'

// Projecting boxes on the approach from the station. Coordinates on the
// new face run outwards from the masonry. No posts on the pavement.
export function blade(f:Face,x:number,y:number,w:number,h:number,color:number,offset=.25){
  const point=(d:number):Point=>[f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u]
  const box=new Face(point(offset),point(offset+w),f.batches)
  for(const v of [.1,h-.14])f.box(x,y+v,.062,.04,offset+.02,offset+.04,0x343d3e,true)
  box.box(w/2,y,w,h,.061,.122,color,true)
  return box
}

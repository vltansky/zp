import type {Point} from '../../../../types.ts'

/** Local metres on a rotated plan: `s` runs from `origin` to `end`, `t` a quarter turn clockwise from it on the map. */
export function axes(origin:Point,end:Point){
  const l=Math.hypot(end[0]-origin[0],end[1]-origin[1]),u=(end[0]-origin[0])/l,v=(end[1]-origin[1])/l
  const at=(s:number,t:number):Point=>[origin[0]+s*u-t*v,origin[1]+s*v+t*u]
  return {
    at,
    of:([x,z]:Point):Point=>[(x-origin[0])*u+(z-origin[1])*v,(z-origin[1])*u-(x-origin[0])*v],
    /** Plan numbers of an upright rectangle, for a block row. */
    rect:(s0:number,s1:number,t0:number,t1:number)=>[at(s0,t0),at(s1,t0),at(s1,t1),at(s0,t1)].flat()
  }
}

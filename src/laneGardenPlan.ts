import type {Point} from './types.ts'

// Inferred planting and resting place on the open side of the service
// lane. The coordinates are measured from the walk, not a cadastral survey.
const u=.58643,v=-.809999
type Plot={kind:'seat'|'garden';p:Point;span:number}
function plot(kind:Plot['kind'],s:number,t:number,span:number):Plot{
  return {kind,p:[19.725+s*u-t*v,-235.038+s*v+t*u],span}
}
export const laneAngle=Math.atan2(v,u)
export const laneGarden=[plot('garden',76,4.55,5.2),plot('seat',81.8,4.49,2),plot('garden',86,4.55,4.5),
  plot('garden',111,4.4,6.3),plot('garden',121,-4.58,3.6)]
export function edgePoints({p,span}:Plot){
  const pieces=Math.ceil(span/.36),row:Point[]=[]
  for(let i=0;i<=pieces;i++){
    const d=span*(i/pieces-.5)
    row.push([p[0]+u*d,p[1]+v*d])
  }
  return row
}

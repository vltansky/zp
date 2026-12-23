import {sobornyi169} from '../../quarter16Entries.ts'
import type {EntrancePlace} from '../place.ts'
import type {Point} from '../../types.ts'

// OSM pub 442085471 projected along the avenue-facing edge of 169.
export function portalOffset(p:Point[]){
  const [[x,z],[u,v]]=p.slice(1,3)
  return ((339.58-u)*(x-u)+(-193.96-v)*(z-v))/Math.hypot(x-u,z-v)
}
export const place:EntrancePlace={name:'pinta',approaches:[[sobornyi169,({p},push)=>{
  const mid=portalOffset(p)-Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1])/2
  push(1,undefined,[
    [mid+1.8,.3,17.8,.6],[mid,.37,3.12,.74],
    [mid-2.02,.56,.92,1.12],[mid+2.02,.56,.92,1.12]
  ])
  return false
}]]}

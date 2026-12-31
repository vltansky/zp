import type {EntrancePlace} from '../place.ts'
import {corner12} from '../scenery/pavlokichkaskaPlan.ts'

// Project the two rows facing the street. Leave room at both ends.
export const projection=.74
export const place:EntrancePlace={name:'hlazovoho',approaches:[[corner12,({p},push)=>{
  if(p.length!==6)return false
  for(const k of [4,5]){
    const [x,z]=p[k],[a,b]=p[(k+1)%p.length]
    push(k,undefined,[[0,projection/2,Math.hypot(x-a,z-b)-.6,projection]])
  }
  return true
}]]}

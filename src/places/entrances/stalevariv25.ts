import type {EntrancePlace} from '../place.ts'

// The later grocery pin locates the bay, not its historical tenant.
// Offset along the first wall measured from p[1] towards p[0].
export const groceryBay={host:47497162,node:14155389410,at:45.7643,width:11.6,depth:1.8}
const {host,at,width,depth}=groceryBay
export const place:EntrancePlace={name:'stalevariv-25',approaches:[[host,(b,push)=>{
  const [[x,z],[u,v]]=b.p
  push(0,undefined,[[at-Math.hypot(x-u,z-v)/2,depth/2,width,depth]])
  return false
}]]}

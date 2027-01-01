import type {EntrancePlace} from '../place.ts'

// Measured from the northern corner p[4]. The approach axis runs from p[5].
export const house=164033452,pit={at:3.8,width:5.6,depth:1.65}
export const place:EntrancePlace={name:'profspilok-stair',approaches:[[house,({p},push)=>{
  if(p.length!==6)return false
  const length=Math.hypot(p[4][0]-p[5][0],p[4][1]-p[5][1])
  push(4,undefined,[[length/2-pit.at,pit.depth/2,pit.width,pit.depth]])
  return false
}]]}

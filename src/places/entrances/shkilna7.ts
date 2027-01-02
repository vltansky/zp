import {reach,shkilna7,shops,streetEdge} from '../scenery/shkilnaPlan.ts'
import type {EntrancePlace,Solid} from '../place.ts'

// Shop pavilions stand 1.2 m proud of the wall; stair doors stay clear.
export const place:EntrancePlace={name:'shkilna',approaches:[[shkilna7,(b,push)=>{
  const edge=streetEdge(b.p),a=b.p[edge],end=b.p[(edge+1)%b.p.length]
  const length=Math.hypot(end[0]-a[0],end[1]-a[1]),forward=end[0]>a[0]
  push(edge,undefined,shops.map(({from,to}):Solid=>{
    const s=(from+to)/2
    return [forward?length/2-s:s-length/2,reach.shop/2,to-from,reach.shop]
  }))
  return true
}]]}

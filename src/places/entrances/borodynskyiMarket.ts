import type {EntrancePlace,Solid} from '../place.ts'
import {awningPosts,hall,tentLegs} from '../scenery/borodynskyiMarket.ts'

export const place:EntrancePlace={name:'borodynskyi-market',approaches:[[hall,({p},push)=>{
  if(p.length!==8)return false
  for(const edge of [2,3]){
    const [x,z]=p[edge],end=p[edge+1],width=Math.hypot(end[0]-x,end[1]-z)
    const posts=edge===2?tentLegs(width):awningPosts
    push(edge,undefined,posts.map(([u,d]):Solid=>[u-width/2,d,.075,.075]))
  }
  return true
}]]}

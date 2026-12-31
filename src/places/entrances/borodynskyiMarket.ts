import {stair96} from '../../edu/borodynskyi.ts'
import type {EntrancePlace,Solid} from '../place.ts'
import {awningPosts,hall,tentLegs} from '../scenery/borodynskyiMarket.ts'

export const place:EntrancePlace={name:'borodynskyi-market',approaches:[[22206015,({p},push)=>{
  if(p.length!==22)return false
  push(stair96.edge,stair96,[-1,1].map(s=>[s*2.85,2.25,.46,.48] as const))
  return true
}],[hall,({p},push)=>{
  if(p.length!==8)return false
  for(const edge of [2,3]){
    const [x,z]=p[edge],end=p[edge+1],width=Math.hypot(end[0]-x,end[1]-z)
    const posts=edge===2?tentLegs(width):awningPosts
    push(edge,undefined,posts.map(([u,d]):Solid=>[u-width/2,d,.075,.075]))
  }
  return true
}]]}

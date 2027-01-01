import {depth,hall,piers} from '../scenery/pravoberezhnyiMarket.ts'
import type {EntrancePlace,Solid} from '../place.ts'

export const place:EntrancePlace={name:'pravoberezhnyi-market',approaches:[[hall,({p,height},push)=>{
  if(p.length!==4||height!==8.1)return false
  const width=Math.hypot(p[3][0]-p[2][0],p[3][1]-p[2][1])
  push(2,undefined,piers.map((x):Solid=>[x-width/2,depth,.5,.5]))
  return true
}]]}

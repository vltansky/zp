import type {EntrancePlace} from '../place.ts'
import {grill} from '../scenery/kichkasStop.ts'

export const parasols=[-1.83,1.83],depth=4.8,table=.82
export const place:EntrancePlace={name:'kichkas-stop',approaches:[[grill,(b,push)=>{
  if(b.p.length!==4||b.levels!==1)return false
  push(1,undefined,parasols.map(x=>[x,depth,table,table]))
  return true
}]]}

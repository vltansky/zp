import {cafe,columns,depth,pier,width} from '../scenery/diagonalPlan.ts'
import type {EntrancePlace,Solid} from '../place.ts'

export const place:EntrancePlace={name:'diagonal-cafe',approaches:[[cafe,(_,push)=>{
  push(2,undefined,columns.map((u):Solid=>[u-width/2,depth-pier/2,pier,pier]))
  return true
}]]}

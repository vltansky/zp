import {bank111a,columns} from '../scenery/sobornyi111a.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'sobornyi-111a',approaches:[[bank111a,(b,push)=>{
  if(b.levels!==5||b.p.length!==4)return false
  push(1,undefined,columns)
  return true
}]]}

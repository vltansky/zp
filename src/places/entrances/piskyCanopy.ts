import {canopyId,canopyPost} from '../scenery/piskyPlan.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'pisky-canopy',approaches:[[canopyId,(building,push)=>{
  if(building.p.length!==4)return false
  push(1,undefined,[canopyPost])
  return true
}]]}

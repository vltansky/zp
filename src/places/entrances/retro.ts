import {retroBlocked,retroId} from '../../retroPlan.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'retro',interiors:[[retroId,()=>({
  floor:()=>undefined,ceiling:()=>undefined,blocked:(x,z,r)=>retroBlocked(x,z,r)
})]]}

import {passportEntries} from '../../metalYardPassportPlan.ts'
import type {EntrancePlace,Push} from '../place.ts'
import type {Building} from '../../types.ts'

export const place:EntrancePlace={
  name:'sobornyi-passports',
  toeAligned:passportEntries.keys(),
  approaches:[...passportEntries].map(([id,doors])=>[id,(_building:Building,push:Push)=>{
    for(const door of doors)push(door.edge,door)
    return true
  }]),
}

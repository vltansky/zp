import {statsSummary,unsavedTrip} from './playerStats.ts'
import {readSave} from './playerSave.ts'

export const playSeconds={guest:300,mint:900,purple:1800,plate:3600,gold:7200,frame:18000,pearl:36000} as const
export function activeSeconds(){
  const trip=unsavedTrip().seconds
  try{return statsSummary(readSave('zp-stats')??undefined).seconds+trip}catch{return trip}
}

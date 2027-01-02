import {statsSummary,unsavedTrip} from './playerStats.ts'
import {readSave} from './playerSave.ts'

export {playSeconds} from './publicStyle.ts'
export function activeSeconds(){
  const trip=unsavedTrip().seconds
  try{return statsSummary(readSave('zp-stats')??undefined).seconds+trip}catch{return trip}
}

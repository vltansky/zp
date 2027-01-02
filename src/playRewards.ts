import {statsSummary,unsavedTrip} from './playerStats.ts'
import {readSave} from './playerSave.ts'
import {own} from './roleBadge.ts'

export {playSeconds} from './publicStyle.ts'
// Administrators get every finish, paint and award without the hours behind it.
export const unlimited=()=>own.badge.startsWith('admin.')
// Finite, because progress bars refuse Infinity.
export const allHours=1e9
export function activeSeconds(){
  if(unlimited())return allHours
  const trip=unsavedTrip().seconds
  try{return statsSummary(readSave('zp-stats')??undefined).seconds+trip}catch{return trip}
}

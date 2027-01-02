import {parse,storageKey} from '../games/progress.ts'
import {playerStore} from '../playerSave.ts'
import {daysOf,streak} from './calendar.ts'

/** The streak as it is saved now. Start-up code reads it without loading the games. */
export function savedStreak(){
  try{return streak(daysOf(parse(playerStore.getItem(storageKey)).best))}
  catch{return streak([])}// Blocked storage.
}

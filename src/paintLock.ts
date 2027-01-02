import {savedStreak} from './daily/book.ts'
import {colours} from './palette.ts'
import {allHours} from './playRewards.ts'

/** Whether the player may use this colour. Administrators have every one. `n` is a place in `colours` from one, 0 for the factory's. */
export function paintOpen(n:number,seconds:number){
  const paint=colours[n-1]
  return (paint?.seconds??0)<=seconds&&(!paint?.streak||seconds>=allHours||savedStreak().longest>=paint.streak)
}
/** A colour that had to be earned. */
export const earnedPaint=(n:number)=>!!(colours[n-1]?.seconds||colours[n-1]?.streak)

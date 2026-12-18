import {axis,midline} from './damba.ts'
import type {Point} from './types.ts'

// The descending carriageway runs on the positive side of the median.
// Stay on the deck and finish before the lanes split at the foot.
export const descent:Point[]=Array.from({length:37},(_,i)=>{
  const s=34+i*20
  return axis(s,midline(s)+5)
})
export function duration(seconds:number){
  const n=Math.floor(seconds)
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
}

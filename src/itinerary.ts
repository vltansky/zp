import {across,along,axis,midline,outside} from './damba.ts'
import type {Point} from './types.ts'

// The descending carriageway runs on the positive side of the median.
// Stay on the deck and finish before the lanes split at the foot.
export const descent:Point[]=Array.from({length:37},(_,i)=>{
  const s=34+i*20
  return axis(s,midline(s)+5)
})
export function atFinish(x:number,z:number,goal:Point,drive:boolean){
  if(Math.hypot(x-goal[0],z-goal[1])>=(drive?9:1.55))return false
  if(!drive)return true
  // The Damba radius reaches the uphill lanes across the solid divider.
  // Use the same section as the collision rails to keep all downhill lanes eligible.
  const s=along(x,z),side=across(x,z)
  return side>midline(s)&&side<outside(s,1)
}
export function duration(seconds:number){
  // Repeated fractional ticks can leave a whole second a few picoseconds short.
  const n=Math.floor(seconds+1e-9)
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
}

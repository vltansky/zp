import {across,along,axis,midline,outside,roadLevel} from './damba.ts'
import {distance,nearest} from './geography.ts'
import type {Point} from './types.ts'

// The descending carriageway runs on the positive side of the median.
// Stay on the deck and finish before the lanes split at the foot.
export const descent:Point[]=Array.from({length:37},(_,i)=>{
  const s=34+i*20
  return axis(s,midline(s)+5)
})

// Use the two bends at the foot and the one-way Haharina link from 2016.
// Round the two corners inside the junction, before the pedestrian crossing.
const viaHaharina:Point[]=[
  axis(910,-42.1),axis(848,-22.7),axis(782,-9.5),
  ...Array.from({length:9},(_,i)=>{
    const a=i*Math.PI/8
    return axis(-26.2-7.2*Math.sin(a),-7.2*Math.cos(a))
  }),
  axis(6,7),...descent
]
export function descentFrom(p:Point,y:number){
  const s=along(...p),side=across(...p)
  // Keep the lower road and stream separate even where they share the same map pixels.
  if(s< -38||s>910||Math.abs(y-roadLevel(s))>2)return descent
  // Below the rails the one-way approach bends away from the deck axis.
  if(s>782){
    const i=s>848?0:1
    return distance(p,nearest(...p,viaHaharina[i],viaHaharina[i+1]))<6?viaHaharina:descent
  }
  const limit=s<0?outside(s,1):midline(s)
  return side>outside(s,-1)&&side<limit?viaHaharina:descent
}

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

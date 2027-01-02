import {glassTimes,rimTimes,bodyTimes,tuningCode,validTuning} from './tuning.ts'
import {telemetry} from './telemetry.ts'

export const tintIds=['','tint-light','tint-medium','tint-dark'] as const
export const rimIds=['','rim-black','rim-white','rim-bronze','rim-gold','rim-cobalt','rim-chrome'] as const

export const bodyIds=['','body-hood','body-stripes','body-carbon'] as const

export function eligibleFinishes(seconds:number,vip:boolean){
  const found:string[]=[]
  for(let i=1;i<glassTimes.length;i++)if(validTuning(i,seconds,vip))found.push(tintIds[i])
  for(let i=1;i<rimTimes.length;i++)if(validTuning(tuningCode(0,i,0),seconds,vip))found.push(rimIds[i])
  for(let i=1;i<bodyTimes.length;i++)if(validTuning(tuningCode(0,0,i),seconds,vip))found.push(bodyIds[i])
  return found
}

export function recordEligibility(seconds:number,vip:boolean){
  telemetry?.used('reward-eligible','tuning')
  for(const finish of eligibleFinishes(seconds,vip))telemetry?.used('reward-eligible',finish)
}

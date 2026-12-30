import {sites} from './plan.ts'

export const festivalTree=sites[0]
export const launchStand=[festivalTree.at[0]+18,festivalTree.at[1]-24] as const
export const launchReach=5
export const countdown=10_000
export const showDuration=17_000
export const cooldown=35_000

export type Fireworks={type:'fireworks';starts:number;name:string}

export function readFireworks(value:unknown,now=Date.now()):Fireworks|undefined{
  if(!value||typeof value!=='object')return
  const {type,starts,name}=value as Fireworks
  if(type==='fireworks'&&Number.isSafeInteger(starts)&&starts>now-showDuration&&starts<=now+countdown+2000&&
    typeof name==='string'&&name.length>0&&name.length<48)return {type,starts,name}
}

// The 2026–27 event. Midnight in Europe/Kyiv is 22:00 UTC on this date.
export const celebrationYear=2027
export const kyivMidnight=Date.UTC(celebrationYear-1,11,31,22)
export const midnightDuration=75_000
export const midnightWindow=(now:number,starts=kyivMidnight)=>now>=starts-countdown&&now<starts+midnightDuration
export const overlapsMidnight=(starts:number)=>starts<kyivMidnight+midnightDuration&&starts+showDuration>kyivMidnight-countdown

/** Match the moon icon in the game's time controls, including twilight. */
export function launchChoice(winter:boolean,light:number){
  const night=light<.1
  return winter?(night?'ready':'night'):(night?'winter':'both')
}

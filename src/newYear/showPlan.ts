import {sites} from './plan.ts'

export const festivalTree=sites[0]
export const launchStand=[festivalTree.at[0]+18,festivalTree.at[1]-24] as const
export const launchReach=5
export const countdown=10_000
export const showDuration=17_000
export const cooldown=35_000
export const roomCooldown=120_000
export const launcherCooldown=600_000

/** Fade sound and ambient flash with distance from Festyvalna Square while keeping the 360° sky visible. */
export function fireworkFalloff(distance:number){
  const d=Math.max(0,distance)
  const soundFade=d>=2000?0:d>1600?(2000-d)/400:1
  const sound=soundFade/(1+Math.max(0,d-200)/350)
  const flashFade=d>=1200?0:d>900?(1200-d)/300:1
  const flash=flashFade/(1+Math.max(0,d-150)/220)
  return {sound,flash}
}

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

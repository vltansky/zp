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
export const midnightDuration=180_000
export const rehearsalStart=kyivMidnight-3_600_000
export const rehearsalDuration=75_000
/** A show that starts by itself for the whole city. */
export type Gala={kind:'rehearsal'|'midnight';starts:number;duration:number}
export const galas:readonly Gala[]=[
  {kind:'rehearsal',starts:rehearsalStart,duration:rehearsalDuration},
  {kind:'midnight',starts:kyivMidnight,duration:midnightDuration}
]
/** The show on now or the next one to come. */
export const nextGala=(now:number,plan=galas)=>plan.find(g=>now<g.starts+g.duration)
export const galaWindow=(now:number)=>galas.some(g=>now>=g.starts-countdown&&now<g.starts+g.duration)
export const overlapsGala=(starts:number)=>galas.some(g=>starts<g.starts+g.duration&&starts+showDuration>g.starts-countdown)

/** `?qa&fireworks=midnight` or `rehearsal` plays that show soon after opening, on this screen only. */
export function galaPreview(params:URLSearchParams,now=Date.now()):readonly Gala[]{
  const gala=params.has('qa')&&galas.find(g=>g.kind===params.get('fireworks'))
  return gala?[{...gala,starts:now+60_000}]:galas
}

/** Where to write the year: ahead of the player, but never behind the tall tree of the square. */
export function clearView(eye:{x:number;z:number},yaw:number){
  const ahead=Math.PI-yaw,dx=festivalTree.at[0]-eye.x,dz=festivalTree.at[1]-eye.z,d=Math.hypot(dx,dz)
  if(d>160)return ahead
  // Half of the sign is 16 degrees wide, half of the crown depends on the distance.
  const tree=Math.atan2(dx,dz),clear=.29+Math.atan2(festivalTree.r+1,Math.max(d,1))
  const off=Math.atan2(Math.sin(ahead-tree),Math.cos(ahead-tree))
  return Math.abs(off)<clear?tree+(off<0?-clear:clear):ahead
}

/** Which invitation to show: both shows, the midnight one alone, or none once it begins. */
export function invitation(now:number,plan=galas){
  const next=nextGala(now,plan)
  if(next&&next.starts>now&&next.starts-now<86_400_000)return next.kind
}

/** 100 s as 1:40. */
export const clockLeft=(ms:number)=>{
  const s=Math.ceil(Math.max(0,ms)/1000)
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}

/** Match the moon icon in the game's time controls, including twilight. */
export function launchChoice(winter:boolean,light:number){
  const night=light<.1
  return winter?(night?'ready':'night'):(night?'winter':'both')
}

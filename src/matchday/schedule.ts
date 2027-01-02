// Shared hourly match schedule at Slavutych Arena. Every client derives the
// same wall-clock window from Date.now() (UTC-agnostic): pre-match notice at
// :55, kickoff at :00, ~14.5 min match, then idle until the next hour.
// ?matchday acts as a dev override to force the match live immediately.

const hourMs=3_600_000
const preMatchMs=5*60_000
// Matches loopLength in match.ts (390 + 40 + 396.5 + 40 = 866.5 s).
const matchDurationMs=867_000
// The final whistle in match.ts: both halves and the break. The remaining 40 s are the celebration.
export const matchFinalSeconds=390+40+396.5
export const matchdayForced=new URLSearchParams(globalThis.location?.search).has('matchday')

/** How near the stadium, in metres, its crowd loads. Between the hourly matches it waits only for those who come to play. */
export const crowdReach=(now=Date.now())=>matchActive(now)?480:240

type MatchPhaseWindow={
  state:'idle'|'soon'|'live'
  /** Seconds since kickoff when live (0 during soon/idle). */
  seconds:number
  /** Whole minutes until kickoff when soon/idle (0 when live). */
  minutesUntil:number
  /** Monotonic hour bucket for the upcoming or active match. */
  hourKey:number
  /** Wall-clock timestamp (ms) of the kickoff for this bucket. */
  kickoffAt:number
}

export function matchWindow(now=Date.now(),forced=matchdayForced):MatchPhaseWindow{
  const hour=Math.floor(now/hourMs)
  if(forced)return {state:'live',seconds:0,minutesUntil:0,hourKey:hour,kickoffAt:hour*hourMs}
  const msInHour=((now%hourMs)+hourMs)%hourMs
  if(msInHour<matchDurationMs){
    return {state:'live',seconds:msInHour/1000,minutesUntil:0,hourKey:hour,kickoffAt:hour*hourMs}
  }
  const left=hourMs-msInHour
  const nextHour=hour+1
  if(left<=preMatchMs){
    return {state:'soon',seconds:0,minutesUntil:Math.max(1,Math.ceil(left/60_000)),hourKey:nextHour,kickoffAt:nextHour*hourMs}
  }
  return {state:'idle',seconds:0,minutesUntil:Math.ceil(left/60_000),hourKey:nextHour,kickoffAt:nextHour*hourMs}
}

const matchActive=(now=Date.now(),forced=matchdayForced)=>matchWindow(now,forced).state!=='idle'

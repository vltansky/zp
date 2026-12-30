import type {Point} from '../types.ts'

// Twice an hour one of the timed routes starts for the whole city at once. Every
// game works the plan out from the clock, so no server has to announce it.
export const every=30*60_000
// How long before the start the place is marked on the maps, and the card comes.
export const marked=10*60_000,called=5*60_000
// Metres around the start that count as being there.
export const ring=45
export interface Start{at:number;index:number}
export function nextStart(now:number,routes:number):Start{
  const n=Math.floor(now/every)+1
  return {at:n*every,index:n%routes}
}
// Seconds after the hour that a slow frame or a paused tab may still join.
const grace=2
export type Turn='there'|'count'|'go'|undefined

// Follows one player through the last minutes. Each turn is reported once.
export function starter(){
  let at=0,there=false,counted=false
  return {
    step(now:number,next:Start,spot:Point,x:number,z:number,ready:boolean):Turn{
      const here=ready&&Math.hypot(x-spot[0],z-spot[1])<ring
      // The plan already shows the next start when this one's moment comes.
      if(at&&now>=at){
        const go=here&&there&&now-at<grace*1000
        at=0;there=counted=false
        return go?'go':undefined
      }
      if(next.at-now>marked){at=0;there=counted=false;return}
      at=next.at
      if(!here){there=counted=false;return}
      if(!counted&&at-now<=10_000){there=counted=true;return 'count'}
      if(!there){there=true;return 'there'}
    }
  }
}

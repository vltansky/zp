import type {Point} from '../types.ts'

// What is going on in the city for several people at once. Times come from the
// clock and places from the map, so nothing here asks the server.
export interface Happening{
  id:'match'|'start'|'crowd'|'rally'
  icon:string
  /** One word for the small timer. */
  short:string
  title:string
  note:string
  p:Point
  /** Metres at which the player is there already. */
  near:number
  /** The start, in milliseconds. A crowd has none. */
  at?:number
  live?:boolean
}
// The list names what starts within half an hour.
const ahead=30*60_000
export const soon=(h:Happening,now:number)=>!!h.live||h.at!==undefined&&h.at>now&&h.at-now<=ahead
const away=(h:Happening,[x,z]:Point)=>Math.hypot(h.p[0]-x,h.p[1]-z)
/** What starts within this time, the soonest first and the closest of those that start together. */
export const due=(list:readonly Happening[],now:number,within:number,me:Point)=>
  list.filter(h=>h.at!==undefined&&h.at>now&&h.at-now<within).sort((a,b)=>a.at!-b.at!||away(a,me)-away(b,me))

export const countdown=(ms:number)=>{const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}

// Three players within a street's width of each other are company.
const together=60,few=3
/** The largest group the player is not already with. */
export function crowd(people:readonly {x:number;z:number}[],[x,z]:Point){
  let best:{count:number;p:Point;d:number}|undefined
  for(const a of people){
    const group=people.filter(b=>Math.hypot(a.x-b.x,a.z-b.z)<together)
    if(group.length<few)continue
    const p:Point=[group.reduce((s,b)=>s+b.x,0)/group.length,group.reduce((s,b)=>s+b.z,0)/group.length]
    const d=Math.hypot(p[0]-x,p[1]-z)
    if(d<together*2)continue
    if(!best||group.length>best.count||group.length===best.count&&d<best.d)best={count:group.length,p,d}
  }
  return best
}

// A card first, then a timer until the start. Each start is told once, and a
// player who closes it hears no more of that one.
const reading=12
export type Stage='none'|'card'|'timer'
export function teller(){
  let told=0,closed=0,left=0
  return {
    step(dt:number,at:number|undefined):{stage:Stage;fresh:boolean}{
      if(at===undefined){left=0;return {stage:'none',fresh:false}}
      const fresh=told!==at
      if(fresh){told=at;left=reading}
      else left=Math.max(0,left-dt)
      return {stage:closed===at?'none':left?'card':'timer',fresh}
    },
    shrink(){left=0},
    close(){closed=told}
  }
}

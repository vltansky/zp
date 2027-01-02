import {modeOf,type ModeId} from './list.ts'

// What the relay and the page tell each other about any mode. Each mode adds the
// picture of its own match, see its wire.ts. Older relays and pages never see
// these messages: both sides opt in.

/** Every match runs in steps of this many seconds, in the relay and on the page. */
export const step=1/60
/** Milliseconds between states, for a player and for somebody who watches. */
export const tickGap=50,watchGap=100
/** The first to sign up starts this countdown. With everybody in it is shorter. */
export const gatherTime=60_000,soonTime=10_000
/** The result stays on the screen, then a queue that still waits gets its own countdown. */
export const overTime=12_000,nextTime=30_000
/** A place waits for a broken connection this long, and for a person who does nothing this long. */
export const holdTime=20_000,lazyTime=45
/** A bot plays for a person who has done nothing for this many seconds. */
export const idleLimit=10

/** Where the sign-up stands. Names of the people in the match by their place. */
export interface Status{
  type:ModeId,now:number,phase:'idle'|'gathering'|'playing'|'over'
  /** When the countdown ends. The round is named by the moment it was called. */
  starts:number,round:number
  /** Signed up and not in the match. */
  waiting:number
  people:[number,string][]
  /** Places a person may take right now. */
  free:number
  /** This player's own number in the queue from 0, or place in the match. */
  queue?:number,seat?:number
  score?:[number,number],left?:number
  /** Why a place was lost. */
  lost?:'idle'
  /** Another mode has the venue: nobody can sign up now. */
  taken?:ModeId
}
/** What every state of a match has, whatever the mode puts beside it. */
export interface BaseTick{
  type:`${ModeId}-tick`,round:number
  /** Steps since the start of the match. */
  t:number
  /** What happened since the last message: kind, strength, who, and one more number of the mode. */
  h?:number[][]
  /** Cheers since the last message. */
  r?:number
  /** For one player. The first two are the answered message and its steps. */
  a?:number[]
}

export const isMode=(event:{type:string}):event is Status|BaseTick=>!!modeOf(event.type)

/** The place a new person gets: the team with fewer people, then the team that is behind; the last place first. Places below `first` stay with bots. */
export function teamPlace(taken:ReadonlySet<number>,score:readonly [number,number],side:number,first=0){
  const count=(t:number)=>[...taken].filter(i=>(i<side?0:1)===t).length,a=count(0),b=count(1)
  const team=a!==b?Number(a>b):Number(score[1]<score[0])
  for(const t of [team,1-team])for(let p=side-1;p>=first;p--)if(!taken.has(t*side+p))return t*side+p
}

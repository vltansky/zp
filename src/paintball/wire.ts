import {matchSeconds,most,seats,type Happening,type Input,type Man,type Match,type Phase,type Shot,type State,type Tally} from './rules.ts'
import type {InputRow} from './ask.ts'

// What the page and the relay tell each other about «Прапорець». The relay runs
// the match (relay/paintball.js); pages send the stick, the aim and the trigger
// and get the state back. Both sides opt in, so older ones never see a message.

/** The first to sign up starts this countdown. With everybody in it is shorter. */
export const gatherTime=60_000,soonTime=10_000
/** The result stays on the screen, then a queue that still waits gets its own countdown. */
export const overTime=12_000,nextTime=30_000
/** A place waits for a broken connection this long, and for a person who does nothing this long. */
export const holdTime=20_000,lazyTime=45
/** Nobody comes on for the last seconds. */
export const lateTime=30
/** Seconds before the first round: the pages load the field and bring people to it. */
export const walkOut=7
export const matchLength=matchSeconds
/** Milliseconds between states, for a player and for somebody who watches. */
export const tickGap=50,watchGap=100
/** Who stands this near the middle of the field gets the match, in metres. */
export const watchReach=150
/** Where the sign-up stands. Names of the people on the field by their place in the match. */
export interface Status{
  type:'paintball',now:number,phase:'idle'|'gathering'|'playing'|'over'
  /** When the countdown ends. The round is named by the moment it was called. */
  starts:number,round:number
  /** Signed up and not on the field. */
  waiting:number
  people:[number,string][]
  /** Places a person may take right now. */
  free:number
  /** This player's own number in the queue from 0, or place in the match. */
  queue?:number,seat?:number
  score?:[number,number],left?:number
  /** Why a place was lost. */
  lost?:'idle'
}
/** The match at one moment. Centimetres, thousandths of a radian and steps of 1/60 s. */
export interface Tick{
  type:'paintball-tick',round:number,t:number
  /** Phase, seconds played, steps of this round, score, players on a side. */
  p:number,c:number,d:number,s:[number,number],z:number
  /** The flag: place and who carries it, -1 for nobody. */
  f:[number,number,number]
  /** Five numbers for each man: u, v, yaw, up, state. */
  m:number[]
  /** New balls: man, number, tick, steps of help, u, v, yaw, up. */
  b?:number[][]
  h?:number[][]
  /** For one player: answered message and its steps, speed, time left in a state, the gun and its balls, 1 while a person plays. */
  a?:number[]
  /** Their hits, times painted, flags, balls. */
  y?:number[]
}

export const phases:readonly Phase[]=['ready','play','flag','time','full']
export const states:readonly State[]=['in','out','safe','bench']
const kinds:readonly Happening['kind'][]=['hit','take','drop','home','score','go','time','full']
const cm=(x:number)=>Math.round(x*100),milli=(x:number)=>Math.round(x*1000)
const angle=(x:number)=>milli(Math.atan2(Math.sin(x),Math.cos(x)))

export const inputRow=(seq:number,steps:number,c:Input,seen:number):InputRow=>
  [seq,steps,cm(c.u),cm(c.v),angle(c.yaw),Math.max(-1200,Math.min(1200,milli(c.pitch))),Number(c.fire)+2*Number(c.refill),Math.max(0,Math.round(seen))]
export const readInput=([,,u,v,yaw,pitch,keys]:InputRow):Input=>
  ({u:u/100,v:v/100,yaw:yaw/1000,pitch:pitch/1000,fire:!!(keys&1),refill:!!(keys&2)})

export function tickOf(m:Match,round:number):Tick{
  const f=m.flag
  return {type:'paintball-tick',round,t:m.tick,p:phases.indexOf(m.phase),c:Math.floor(m.clock/60),d:m.round,s:[...m.score],z:m.size,
    f:[cm(f.u),cm(f.v),f.holder],
    m:m.men.flatMap(o=>o.state==='bench'?[0,0,0,0,3]:[cm(o.u),cm(o.v),angle(o.yaw),milli(o.pitch),states.indexOf(o.state)])}
}
export const fired=(list:readonly Shot[])=>list.map(s=>[s.man,s.n,s.tick,s.lead,cm(s.u),cm(s.v),angle(s.yaw),milli(s.pitch)])
export const readFired=([man,n,tick,lead,u,v,yaw,pitch]:readonly number[],h:number):Shot=>
  ({man,n,tick,lead,u:u/100,v:v/100,h,yaw:yaw/1000,pitch:pitch/1000})
export const happened=(list:readonly Happening[])=>list.map(h=>h.kind==='hit'?[0,h.man,h.n,h.who,cm(h.u),cm(h.v),cm(h.h)]:[kinds.indexOf(h.kind),h.man])
export const readHappened=([kind,man,n,who,u,v,h]:readonly number[]):Happening=>
  kind?{kind:kinds[kind],man} as Happening:{kind:'hit',man,n,who,u:u/100,v:v/100,h:h/100}
export function ownOf(m:Man,answered:number,used:number,person:boolean){
  const t=m.tally
  return {a:[answered,used,cm(m.vu),cm(m.vv),m.left,m.cool,m.ammo,m.refill,m.shots,Number(person)],y:[t.hits,t.painted,t.flags,t.shots]}
}
export const readTally=([hits,painted,flags,shots]:readonly number[]):Tally=>({hits,painted,flags,shots})

/** The place a new person gets: the side with fewer people, then the side that is behind. */
export function placeFor(taken:ReadonlySet<number>,score:readonly [number,number]=[0,0]){
  const count=(t:number)=>[...taken].filter(i=>(i<most?0:1)===t).length,a=count(0),b=count(1)
  const team=a!==b?Number(a>b):Number(score[1]<score[0])
  for(const t of [team,1-team])for(let p=0;p<most;p++)if(!taken.has(t*most+p))return t*most+p
}
export {seats}

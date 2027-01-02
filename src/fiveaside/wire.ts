import {matchSeconds,side,type Happening,type Input,type Match,type Phase,type State,type Tally} from './rules.ts'
import type {InputRow} from './ask.ts'

// What the page and the relay tell each other about five-a-side. The relay runs
// the match (relay/football.js); pages send the stick and the buttons and get
// the state back. Older relays and pages never see these messages: both sides opt in.

export const seats=8
/** The first to sign up starts this countdown. With everybody in it is shorter. */
export const gatherTime=60_000,soonTime=10_000
/** The result stays on the screen, then a queue that still waits gets its own countdown. */
export const overTime=12_000,nextTime=30_000
/** A place waits for a broken connection this long, and for a person who does nothing this long. */
export const holdTime=20_000,lazyTime=45
/** Nobody comes on for the last seconds. */
export const lateTime=30
/** Seconds before the first kick-off: the pages load the pitch and bring people to it. */
export const walkOut=7
export const matchLength=matchSeconds
/** Milliseconds between states, for a player and for somebody who watches. */
export const tickGap=50,watchGap=100
/** Who stands this near the centre spot gets the match, in metres. */
export const watchReach=300
/** Where the sign-up stands. Names of the people on the pitch by their place in the match. */
export interface Status{
  type:'football',now:number,phase:'idle'|'gathering'|'playing'|'over'
  /** When the countdown ends. The round is named by the moment it was called. */
  starts:number,round:number
  /** Signed up and not on the pitch. */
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
/** The match at one moment. Centimetres, hundredths of a radian and steps of 1/60 s. */
export interface Tick{
  type:'football-tick',round:number,t:number
  /** Phase, seconds played, score, ball with its speed, who has it (-1 nobody), the side that touched it last. */
  p:number,c:number,s:[number,number],b:number[],o:number,l:number
  /** Five numbers for each man: u, v, the way he faces, state, steps since his last kick. */
  m:number[]
  h?:[number,number,number,number][]
  g?:[number,number,number]
  /** Cheers since the last message. */
  r?:number
  /** For one player: answered message and its steps, speed, time left in a state, stamina, steps since his tackle, 1 while a person plays. */
  a?:number[]
  /** Their goals, assists, tackles, saves, passes. */
  y?:number[]
}

export const phases:readonly Phase[]=['kickoff','play','goal','out','full']
export const states:readonly State[]=['free','tackle','down','dive']
const kinds:readonly Happening['kind'][]=['kick','pass','shot','post','board','tackle','save','goal','out','kickoff','whistle']
const cm=(x:number)=>Math.round(x*100)

export const inputRow=(seq:number,steps:number,c:Input):InputRow=>
  [seq,steps,cm(c.u),cm(c.v),Number(c.sprint)+2*Number(c.pass)+4*Number(c.tackle),cm(c.shoot)]
export const readInput=([,,u,v,keys,shoot]:InputRow):Input=>
  ({u:u/100,v:v/100,sprint:!!(keys&1),pass:!!(keys&2),tackle:!!(keys&4),shoot:shoot/100})

export function tickOf(m:Match,round:number):Tick{
  const b=m.ball,g=m.lastGoal
  return {type:'football-tick',round,t:Math.round(m.time*60),p:phases.indexOf(m.phase),c:Math.floor(m.clock),s:[...m.score],
    b:[b.u,b.v,b.h,b.vu,b.vv,b.vh].map(cm),o:m.owner??-1,l:m.last,
    m:m.men.flatMap(o=>[cm(o.u),cm(o.v),cm(Math.atan2(o.fu,o.fv)),
      // The state, whether the last kick was a pass, and the side a keeper dives to.
      states.indexOf(o.state)+(o.passed?4:0)+(o.vu<0?8:0),Math.min(99,Math.max(0,Math.round((m.time-o.kicked)*60)))]),
    ...m.phase==='goal'&&g&&{g:[g.man,g.team,Number(g.own)]}}
}
export const happened=(list:readonly Happening[]):NonNullable<Tick['h']>=>list.map(h=>[kinds.indexOf(h.kind),cm(h.power),h.man??-1,h.team??-1])
export const readHappened=([kind,power,man,team]:readonly number[]):Happening=>
  ({kind:kinds[kind],power:power/100,...man>=0&&{man},...team>=0&&{team:team as 0|1}})
export function ownOf(m:Match,i:number,answered:number,used:number,person:boolean){
  const o=m.men[i],t=o.tally
  return {a:[answered,used,cm(o.vu),cm(o.vv),Math.round(o.left*100),Math.round(o.stamina*1000),Math.min(999,Math.round((m.time-o.lastTackle)*60)),Number(person)],
    y:[t.goals,t.assists,t.tackles,t.saves,t.passes]}
}
export const readTally=([goals,assists,tackles,saves,passes]:readonly number[]):Tally=>({goals,assists,tackles,saves,passes})

/** The place a new person gets: the side with fewer people, then the side that is behind; forwards first. */
export function placeFor(taken:ReadonlySet<number>,score:readonly [number,number]=[0,0]){
  const count=(t:number)=>[...taken].filter(i=>(i<side?0:1)===t).length,a=count(0),b=count(1)
  const team=a!==b?Number(a>b):Number(score[1]<score[0])
  for(const t of [team,1-team])for(let p=side-1;p>0;p--)if(!taken.has(t*side+p))return t*side+p
}

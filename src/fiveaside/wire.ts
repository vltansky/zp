import {matchSeconds,side,type Happening,type Input,type Match,type Phase,type State,type Tally} from './rules.ts'
import type {InputRow} from '../modes/list.ts'
import {teamPlace,type BaseTick} from '../modes/wire.ts'

// What the page and the relay tell each other about five-a-side. The relay runs
// the match (relay/modes/host.js); pages send the stick and the buttons and get
// the state back. Older relays and pages never see these messages: both sides opt in.

export const seats=8
/** Nobody comes on for the last seconds. */
export const lateTime=30
/** Seconds before the first kick-off: the pages load the pitch and bring people to it. */
export const walkOut=7
export const matchLength=matchSeconds
/** Who stands this near the centre spot gets the match, in metres. */
export const watchReach=300
/** The match at one moment. Centimetres, hundredths of a radian and steps of 1/60 s. */
export interface Tick extends BaseTick{
  type:'football-tick'
  /** Phase, seconds played, score, ball with its speed, who has it (-1 nobody), the side that touched it last. */
  p:number,c:number,s:[number,number],b:number[],o:number,l:number
  /** Five numbers for each man: u, v, the way he faces, state, steps since his last kick. */
  m:number[]
  g?:[number,number,number]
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
export const readInput=([,,u,v,keys,shoot]:readonly number[]):Input=>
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

/** Forwards first, and never the keeper. */
export const placeFor=(taken:ReadonlySet<number>,score:readonly [number,number]=[0,0])=>teamPlace(taken,score,side,1)

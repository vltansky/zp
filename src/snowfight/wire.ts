import type {InputRow} from '../modes/list.ts'
import {teamPlace,type BaseTick} from '../modes/wire.ts'
import {frozen,side,type Fight,type Happening,type Input,type Phase,type Tally} from './rules.ts'

// The picture of a snow fight on its way from the relay to the pages, and the
// stick and the button on their way back.

export const seats=side*2
/** Seconds before the first round: the pages load the arena and bring people to it. */
export const walkOut=7
/** Who stands this near the middle gets the fight, in metres. */
export const watchReach=300
/** Centimetres, hundredths of a radian and steps of 1/60 s. */
export interface Tick extends BaseTick{
  type:'snowfight-tick'
  /** Phase, seconds played of the round, number of the round, rounds won, the side that won the last one (-1 nobody). */
  p:number,c:number,n:number,s:[number,number],w:number
  /** Six numbers for each man: u, v, the way he faces, hits, hundredths of a thaw, steps since his throw. */
  m:number[]
  /** Four for each ball in the air: its number, u, v, h. */
  b:number[]
  /** For one player: answered message and its steps, speed, 1 while a person plays. */
  a?:number[]
  /** Their hits, men frozen, men thawed. */
  y?:number[]
}
export const phases:readonly Phase[]=['ready','play','round','full']
const kinds:readonly Happening['kind'][]=['throw','hit','freeze','thaw','wall','start','round','end']
const cm=(x:number)=>Math.round(x*100)

export const inputRow=(seq:number,steps:number,c:Input):InputRow=>[seq,steps,cm(c.u),cm(c.v),Number(c.throw)]
export const readInput=([,,u,v,keys]:readonly number[]):Input=>({u:u/100,v:v/100,throw:!!(keys&1)})
export const tickOf=(f:Fight,round:number):Tick=>({type:'snowfight-tick',round,t:Math.round(f.time*60),p:phases.indexOf(f.phase),c:Math.floor(f.clock),n:f.round,s:[...f.score],w:f.won??-1,
  m:f.men.flatMap(m=>[cm(m.u),cm(m.v),cm(Math.atan2(m.fu,m.fv)),m.hits,frozen(m)?cm(m.thaw):0,Math.min(99,Math.round((f.time-m.thrown)*60))]),
  b:f.balls.flatMap(b=>[b.id,cm(b.u),cm(b.v),cm(b.h)])})
export const happened=(list:readonly Happening[])=>list.map(h=>[kinds.indexOf(h.kind),h.man??-1,h.by??-1])
export const readHappened=([kind,man,by]:readonly number[]):Happening=>({kind:kinds[kind],...man>=0&&{man},...by>=0&&{by}})
export function ownOf(f:Fight,i:number,answered:number,used:number,person:boolean){
  const m=f.men[i],t=m.tally
  return {a:[answered,used,cm(m.vu),cm(m.vv),Number(person)],y:[t.hits,t.froze,t.thawed]}
}
export const readTally=([hits,froze,thawed]:readonly number[]):Tally=>({hits,froze,thawed})
export const placeFor=(taken:ReadonlySet<number>,score:readonly [number,number]=[0,0])=>teamPlace(taken,score,side)

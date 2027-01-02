import type {InputRow} from '../modes/list.ts'
import {teamPlace,type BaseTick} from '../modes/wire.ts'
import {side,type Game,type Gun,type Happening,type Input,type Phase,type Tally} from './rules.ts'

// The picture of a paintball round on its way from the relay to the pages, and the
// stick, the aim and the buttons on their way back. Balls in the air are not sent:
// a shot is, and every page flies the same ball.

export const seats=side*2
/** Seconds before the first round: the pages load the arena and bring people to it. */
export const walkOut=7
/** Who stands this near the middle gets the game, in metres. */
export const watchReach=300
/** Centimetres, thousandths of a radian and steps of 1/60 s. */
export interface Tick extends BaseTick{
  type:'paintball-tick'
  /** Phase, seconds played of the round, number of the round, rounds won, the side that won the last one (-1 nobody). */
  p:number,c:number,n:number,s:[number,number],w:number
  /** Five numbers for each man: u, v, yaw, pitch, and 1 out, 2 crouches, 4 loads. */
  m:number[]
  /** The flag: u, v, and who has it (-1 nobody). */
  f:number[]
  /** For one player: answered message and its steps, speed, 1 while a person plays, then the marker: balls, pods, steps of loading, balls shot. */
  a?:number[]
  /** Their hits, flags brought in, balls shot. */
  y?:number[]
}
export const phases:readonly Phase[]=['ready','play','round','full']
const kinds:readonly Happening['kind'][]=['shot','out','flag','drop','hung','start','round','end']
const cm=(x:number)=>Math.round(x*100),turn=Math.PI*2
const mrad=(x:number)=>Math.round(x*1000)

export const mostPitch=.8
export const inputRow=(seq:number,steps:number,c:Input):InputRow=>[seq,steps,cm(c.u),cm(c.v),Number(c.fire)+Number(c.crouch)*2+Number(c.load)*4,
  mrad((((c.yaw??0)%turn)+turn)%turn),mrad(Math.max(-mostPitch,Math.min(mostPitch,c.pitch)))]
export const readInput=([,,u,v,keys,yaw,pitch]:readonly number[]):Input=>({u:u/100,v:v/100,fire:!!(keys&1),crouch:!!(keys&2),load:!!(keys&4),yaw:yaw/1000,pitch:pitch/1000})
export const tickOf=(g:Game,round:number):Tick=>({type:'paintball-tick',round,t:Math.round(g.time*60),p:phases.indexOf(g.phase),c:Math.floor(g.clock),n:g.round,s:[...g.score],w:g.won??-1,
  m:g.men.flatMap(m=>[cm(m.u),cm(m.v),mrad(Math.atan2(Math.sin(m.yaw),Math.cos(m.yaw))),mrad(m.pitch),Number(m.out)+Number(m.crouch)*2+Number(m.loading>0)*4]),
  f:[cm(g.flag.u),cm(g.flag.v),g.flag.by]})
export const happened=(list:readonly Happening[])=>list.map(h=>{
  const kind=kinds.indexOf(h.kind)
  if(h.kind==='shot')return [kind,h.man,mrad(h.yaw),mrad(h.pitch),cm(h.u),cm(h.v),cm(h.h)]
  if(h.kind==='out')return [kind,h.man,h.by,cm(h.h)]
  return [kind,'man' in h?h.man??-1:-1]
})
export function readHappened([k,man,a,b,u,v,h]:readonly number[]):Happening{
  const kind=kinds[k]
  if(kind==='shot')return {kind,man,yaw:a/1000,pitch:b/1000,u:u/100,v:v/100,h:h/100}
  if(kind==='out')return {kind,man,by:a,h:b/100}
  if(kind==='round')return {kind,...man>=0&&{man}}
  return kind==='start'||kind==='end'?{kind}:{kind,man}
}
export function ownOf(g:Game,i:number,answered:number,used:number,person:boolean){
  const m=g.men[i],t=m.tally
  return {a:[answered,used,cm(m.vu),cm(m.vv),Number(person),m.paint,m.pods,Math.ceil(m.loading*60),m.shots],y:[t.outs,t.flags,t.shots]}
}
export const readGun=([,,,,,paint,pods,loading,shots]:readonly number[]):Omit<Gun,'wait'>=>({paint,pods,loading:loading/60,shots})
export const readTally=([outs,flags,shots]:readonly number[]):Tally=>({outs,flags,shots})
export const placeFor=(taken:ReadonlySet<number>,score:readonly [number,number]=[0,0])=>teamPlace(taken,score,side)

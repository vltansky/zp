import * as checkpoints from './checkpoints.ts'
import * as drift from './drift.ts'

// A rally: one player calls the city to something, others join, then it runs for
// everyone who joined. The relay keeps the one true state (relay/rally.js). Each
// kind brings its own place and its own way to score. The best score wins.
export const plans={drift,checkpoints}
export type Kind=keyof typeof plans
const kinds=Object.keys(plans) as Kind[]
export type Act='start'|'join'|'leave'
export type RallyRequest={type:'rally-request',kind:Kind,act:Act}

// The result stays on the screen this long. A player who connects later does not get it.
export const resultTime=15_000
// A shared city rests between rallies, the same kind rests longer, and one player
// cannot keep calling. A lone player bothers nobody.
export const cityGap=180_000,kindGap=900_000,aloneGap=20_000,starterGap=600_000
// How often members hear the scores.
export const progressEvery=500

type Share=[name:string,amount:number]
// Times are on the relay's clock. `over` appears when the run ends, and `top` with it.
// `place`, `mine` and `rank` are this player's own: a member's number, score and standing,
// nothing for others. Nobody has a rank before the first point. `lead` is the best score.
export interface Rally{
  type:'rally',kind:Kind,by:string,starts:number,ends:number,people:number
  place?:number,mine?:number,rank?:number,lead?:Share,over?:number,top?:Share[],taken?:number[]
}
interface Progress{
  type:'rally-progress',starts:number,mine:number,people:number,rank?:number,lead?:Share
  // Checkpoints taken since the last message.
  taken?:number[]
}
export type RallyEvent=Rally|Progress|{type:'rally-wait',until:number}|{type:'rally-clear'}
export const isRally=(event:{type:string}):event is RallyEvent=>event.type.startsWith('rally')

const acts:readonly unknown[]=['start','join','leave'] satisfies Act[]
export const readRequest=({kind,act}:{kind:unknown,act:unknown}):RallyRequest|undefined=>
  (kinds as readonly unknown[]).includes(kind)&&acts.includes(act)?{type:'rally-request',kind:kind as Kind,act:act as Act}:undefined

const amount=(v:unknown)=>v===undefined||typeof v==='number'&&Number.isFinite(v)&&v>=0
const share=(s:unknown)=>Array.isArray(s)&&typeof s[0]==='string'&&typeof s[1]==='number'&&amount(s[1])
/** A newer relay may run a kind this page does not know. Such a rally is not shown. */
export function readRally(value:unknown):Rally|undefined{
  if(!value||typeof value!=='object')return
  const r=value as Rally
  if(r.type==='rally'&&kinds.includes(r.kind)&&typeof r.by==='string'&&Number.isSafeInteger(r.starts)&&Number.isSafeInteger(r.ends)&&r.ends>r.starts&&
    Number.isSafeInteger(r.people)&&[r.people,r.place,r.mine,r.rank,r.over].every(amount)&&
    (r.taken===undefined||Array.isArray(r.taken)&&r.taken.every(Number.isSafeInteger))&&
    (r.top===undefined||Array.isArray(r.top)&&r.top.every(share))&&(r.lead===undefined||share(r.lead)))return r
}

export type Phase='gathering'|'running'|'over'
export const phaseOf=(r:Rally,now:number):Phase=>r.over!==undefined?'over':now<r.starts?'gathering':'running'
/** Until when others can join. */
export const joinEnd=(r:Pick<Rally,'kind'|'starts'|'ends'>)=>r.kind==='checkpoints'?r.ends-checkpoints.joinUntil:r.starts
export const open=(r:Rally,now:number)=>r.over===undefined&&now<joinEnd(r)
export const full=(r:Rally)=>r.people>=plans[r.kind].limit

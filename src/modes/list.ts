// Every game that people play together in the city and the relay runs: football,
// the snow fight and those to come. Start-up code and the relay both read this
// list, so it holds only names and the shape of a message, never a game's code.
// How to add one: docs/modes.md.

const stick=[-100,100] as const
export const modes={
  /** Five-a-side, src/fiveaside. Row: right, forward, buttons (1 sprint, 2 pass, 4 tackle), strength of a shot. */
  football:{venue:'arena',open:true,row:[stick,stick,[0,7],[0,100]]},
  /** Snow fight, src/snowfight. Row: right, forward, buttons (1 throw). */
  snowfight:{venue:'arena',open:false,row:[stick,stick,[0,1]]},
  /** Paintball, src/paintball. Row: right, forward, buttons (1 fire, 2 crouch, 4 load), then yaw and pitch in thousandths of a radian. */
  paintball:{venue:'arena',open:false,row:[stick,stick,[0,7],[0,6284],[-800,800]]}
} as const satisfies Record<string,{
  /** Modes of one venue never run at the same time. */
  venue:'arena',
  /** Everybody sees it. Otherwise it needs its name in the address. */
  open:boolean,
  /** Range of every number a page sends after the message number and its steps. */
  row:readonly(readonly[number,number])[]}>
export type ModeId=keyof typeof modes
export const modeIds=Object.keys(modes) as ModeId[]

/** A group of steps in one message. */
export const mostSteps=6
export type Act='join'|'leave'|'cheer'
/** [number, steps, ...the row of the mode], whole numbers only. */
export type InputRow=number[]
export type Ask={type:`${ModeId}-request`,act:Act}|{type:`${ModeId}-input`,i:InputRow}
const acts:readonly unknown[]=['join','leave','cheer'] satisfies Act[]
const whole=(n:unknown,a:number,b:number)=>Number.isInteger(n)&&(n as number)>=a&&(n as number)<=b

/** The mode and the kind of a message, when it is about a mode at all. */
export function modeOf(type:unknown):{id:ModeId,kind:string}|undefined{
  if(typeof type!=='string')return
  const [id,kind='']=type.split('-',2)
  return Object.hasOwn(modes,id)?{id:id as ModeId,kind}:undefined
}
/** Something a page asks the relay about a mode. */
export const isAsk=(event:{type:string}):event is Ask=>!!modeOf(event.type)
/** What a page may send. Anything else is an invalid frame. */
export function readAsk(data:{type?:unknown,act?:unknown,i?:unknown}):Ask|undefined{
  const mode=modeOf(data.type)
  if(mode?.kind==='request')return acts.includes(data.act)?{type:`${mode.id}-request`,act:data.act as Act}:undefined
  const i=data.i
  if(mode?.kind!=='input'||!Array.isArray(i))return
  const {row}=modes[mode.id]
  return i.length===row.length+2&&whole(i[0],1,1e9)&&whole(i[1],1,mostSteps)&&row.every(([a,b],k)=>whole(i[k+2],a,b))
    ?{type:`${mode.id}-input`,i:[...i] as InputRow}:undefined
}

/** Modes this page takes part in: the open ones, and a hidden one by its name in the address, `?snowfight`.
 * What the address names comes first beside the venue. */
const search=new URLSearchParams(globalThis.location?.search)
const named=modeIds.filter(id=>search.has(id))
export const openModes=[...named,...modeIds.filter(id=>modes[id].open&&!named.includes(id))]

// What a page may send about paintball. Apart from wire.ts, because the start-up
// code reads every message kind and must not bring the whole match along.
/** A group of steps in one message. */
export const mostSteps=6

export type Act='join'|'leave'
type Request={type:'paintball-request',act:Act}
/** [number, steps, along, across, yaw, up, buttons, tick]: hundredths of the stick, thousandths of a
 * radian, buttons 1 fire, 2 refill, and the moment of the match at which the others are on the screen. */
export type InputRow=[number,number,number,number,number,number,number,number]
type Move={type:'paintball-input',i:InputRow}
export type Ask=Request|Move
const acts:readonly unknown[]=['join','leave'] satisfies Act[]
const limits:[number,number][]=[[1,1e9],[1,mostSteps],[-100,100],[-100,100],[-3142,3142],[-1200,1200],[0,3],[0,1e9]]

/** What a page may send. Anything else is an invalid frame. */
export function readAsk(data:{type?:unknown,act?:unknown,i?:unknown}):Ask|undefined{
  if(data.type==='paintball-request')return acts.includes(data.act)?{type:data.type,act:data.act as Act}:undefined
  const i=data.i
  if(data.type!=='paintball-input'||!Array.isArray(i)||i.length!==limits.length)return
  return limits.every(([a,b],k)=>Number.isInteger(i[k])&&i[k]>=a&&i[k]<=b)?{type:data.type,i:[...i] as InputRow}:undefined
}

// What a page may send about five-a-side. Apart from wire.ts, because the start-up
// code reads every message kind and must not bring the whole match along.
/** A group of steps in one message. */
export const mostSteps=6

export type Act='join'|'leave'|'cheer'
type Request={type:'football-request',act:Act}
/** [number, steps, right, forward, buttons, strength]: hundredths, buttons 1 sprint, 2 pass, 4 tackle. */
export type InputRow=[number,number,number,number,number,number]
type Move={type:'football-input',i:InputRow}
export type Ask=Request|Move
const acts:readonly unknown[]=['join','leave','cheer'] satisfies Act[]
const whole=(n:unknown,a:number,b:number):n is number=>Number.isInteger(n)&&(n as number)>=a&&(n as number)<=b

/** What a page may send. Anything else is an invalid frame. */
export function readAsk(data:{type?:unknown,act?:unknown,i?:unknown}):Ask|undefined{
  if(data.type==='football-request')return acts.includes(data.act)?{type:data.type,act:data.act as Act}:undefined
  const i=data.i
  if(data.type!=='football-input'||!Array.isArray(i)||i.length!==6)return
  const [seq,n,u,v,keys,shoot]=i as unknown[]
  return whole(seq,1,1e9)&&whole(n,1,mostSteps)&&whole(u,-100,100)&&whole(v,-100,100)&&whole(keys,0,7)&&whole(shoot,0,100)
    ?{type:data.type,i:[seq,n,u,v,keys,shoot]}:undefined
}

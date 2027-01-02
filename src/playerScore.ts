import {validStyle,type PublicStyle} from './publicStyle.ts'
// What a player shows others on the Tab list: active seconds, metres travelled,
// stars from the tasks and races, places visited. The relay imports this file.
export type Score=[seconds:number,metres:number,stars:number,places:number,style?:PublicStyle]
const most:number[]=[1e8,1e10,9999,9999]

/** Accepts only whole numbers in range. The game counts them, so a changed client can still lie. */
export function readScore(v:unknown):Score|undefined{
  return Array.isArray(v)&&(v.length===4||v.length===5&&validStyle(v[4],v[0]))&&
    most.every((limit,i)=>Number.isInteger(v[i])&&v[i]>=0&&v[i]<=limit)&&
    v[1]<=v[0]*100+100?v as Score:undefined
}

/** Longest time first. Players without a score keep their order below. */
export function ranking(names:readonly string[],scores:ReadonlyMap<string,Score>){
  const of=(name:string)=>scores.get(name)?.[0]??-1
  return [...names].sort((a,b)=>of(b)-of(a))
}

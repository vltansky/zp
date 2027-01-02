import {parse,storageKey} from '../games/progress.ts'
import {readSave,writeSave} from '../playerSave.ts'

// Money earned in the tasks is counted from their stars and never stored, so
// the purse keeps only what was spent: earned minus spent is what is left.
export interface Purse{spent:number;things:string[];paint?:string;wheels?:string}
const place='zp-purse'
let kept:Purse|undefined
const fallback=new Map<string,number>()
export function readPurse(text:string|null|undefined):Purse{
  const empty:Purse={spent:0,things:[]}
  if(!text)return empty
  let data:{[k:string]:unknown}
  try{data=JSON.parse(text) as typeof data}catch{return empty}// Hand-edited or truncated storage starts afresh.
  if(!data||typeof data!=='object')return empty
  const word=(v:unknown)=>typeof v==='string'&&v.length<40?v:undefined
  // Paint used to cost money. It is free now, so the price comes back once.
  // `paint` stays: carPaint.ts reads the last colour from it.
  const had=Array.isArray(data.things)?[...new Set(data.things.filter(t=>word(t)!==undefined) as string[])]:[]
  const things=had.filter(t=>!t.startsWith('paint-')),refund=had.reduce((s,t)=>s+(t==='paint-black'?280:t.startsWith('paint-')?220:0),0)
  return {spent:typeof data.spent==='number'&&data.spent>0&&Number.isFinite(data.spent)?Math.max(0,Math.floor(data.spent)-refund):0,
    things,
    paint:word(data.paint),wheels:word(data.wheels)}
}
const purse=()=>{
  if(kept)return kept
  try{kept=readPurse(readSave(place))}catch{kept=readPurse(null)}// Blocked storage: lives until the page closes.
  return kept
}
let version=1
/** Goes up with every purchase and every change of wheels. */
export const changes=()=>version
const save=()=>{version++;try{writeSave(place,JSON.stringify(kept))}catch{}}// Full or revoked storage.
/** Keeps quest earnings reachable in the wallet when browser storage is blocked or full. */
export function rememberEarned(key:string,amount:number){
  fallback.set(key,Math.max(0,Math.floor(amount)))
}
function earnedKey(key:string){
  let stored=0
  try{stored=Object.values(parse(readSave(key)).best).reduce((n,b)=>n+b.pay,0)}catch{/* Blocked storage: fall back to session earnings. */}
  return Math.max(stored,fallback.get(key)??0)
}
function earned(){return earnedKey('zp-racing')+earnedKey(storageKey)}
export const left=()=>Math.max(0,earned()-purse().spent)
export const owns=(id:string)=>purse().things.includes(id)
export const worn=(what:'wheels')=>purse()[what]
export function wear(what:'wheels',id:string|undefined){purse()[what]=id;save()}
/** Takes the money. `keep` things are bought once. */
export function buy(id:string,price:number,keep=true){
  if(price>left()||keep&&owns(id))return false
  const p=purse()
  p.spent+=price
  if(keep)p.things.push(id)
  save()
  return true
}

import {parse,storageKey} from '../games/progress.ts'

// Money earned in the tasks is counted from their stars and never stored, so
// the purse keeps only what was spent: earned minus spent is what is left.
export interface Purse{spent:number;things:string[];paint?:string;wheels?:string}
const place='zp-purse'
let kept:Purse|undefined
export function readPurse(text:string|null|undefined):Purse{
  const empty:Purse={spent:0,things:[]}
  if(!text)return empty
  let data:{[k:string]:unknown}
  try{data=JSON.parse(text) as typeof data}catch{return empty}// Hand-edited or truncated storage starts afresh.
  if(!data||typeof data!=='object')return empty
  const word=(v:unknown)=>typeof v==='string'&&v.length<40?v:undefined
  return {spent:typeof data.spent==='number'&&data.spent>0&&Number.isFinite(data.spent)?Math.floor(data.spent):0,
    things:Array.isArray(data.things)?[...new Set(data.things.filter(t=>word(t)!==undefined) as string[])]:[],
    paint:word(data.paint),wheels:word(data.wheels)}
}
const purse=()=>{
  if(kept)return kept
  try{kept=readPurse(localStorage.getItem(place))}catch{kept=readPurse(null)}// Blocked storage: lives until the page closes.
  return kept
}
let version=1
/** Goes up with every purchase and every change of paint or wheels. */
export const changes=()=>version
const save=()=>{version++;try{localStorage.setItem(place,JSON.stringify(kept))}catch{}}// Full or revoked storage.
function earned(){
  try{return ['zp-racing',storageKey].reduce((s,k)=>s+Object.values(parse(localStorage.getItem(k)).best).reduce((n,b)=>n+b.pay,0),0)}catch{return 0}// Blocked storage has no record.
}
export const left=()=>Math.max(0,earned()-purse().spent)
export const owns=(id:string)=>purse().things.includes(id)
export const worn=(what:'paint'|'wheels')=>purse()[what]
export function wear(what:'paint'|'wheels',id:string|undefined){purse()[what]=id;save()}
/** Takes the money. `keep` things are bought once. */
export function buy(id:string,price:number,keep=true){
  if(price>left()||keep&&owns(id))return false
  const p=purse()
  p.spent+=price
  if(keep)p.things.push(id)
  save()
  return true
}

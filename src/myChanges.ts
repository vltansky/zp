import {playerStore,readSave,saveScope,writeSave} from './playerSave.ts'
import type {Point} from './types.ts'

// Changes this player took to ChatGPT, so the game can tell when one is accepted. They stay on the device and, for a
// signed-in player, in the account. The public pull request never names the player's account.
export type MyChange={
  /** The hash of the sending code. It proves whose change it is, and nobody can send with it. */
  r:string
  /** The start of the note, for the player to recognise it. */
  t:string
  at:number
  /** Where the player stood. */
  p?:Point
  seen?:true
}
export const changesKey='zp-my-changes'
const limit=20,receipt=/^[\da-f]{64}$/

/** Takes only known fields. The account server uses it too. */
export function changesOf(value:unknown):MyChange[]{
  if(!Array.isArray(value))return []
  const found=new Map<string,MyChange>()
  for(const v of value.slice(0,limit*2) as Partial<Record<keyof MyChange,unknown>>[]){
    if(!v||typeof v.r!=='string'||!receipt.test(v.r)||typeof v.t!=='string'||typeof v.at!=='number'||!Number.isFinite(v.at))continue
    const p=Array.isArray(v.p)&&v.p.length===2&&v.p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6)?[v.p[0],v.p[1]] as Point:undefined
    const seen=v.seen===true||found.get(v.r)?.seen
    found.set(v.r,{r:v.r,t:[...v.t].slice(0,80).join(''),at:v.at,...(p&&{p}),...(seen&&{seen})})
  }
  return [...found.values()].sort((a,b)=>b.at-a.at).slice(0,limit)
}

const read=(member:string|null)=>{
  try{return changesOf(JSON.parse(readSave(changesKey,member)??'[]'))}catch{return []}
}
/** With an account, also what was sent from this browser before signing in. */
export const savedChanges=()=>changesOf([...read(saveScope),...(saveScope?read(null):[])])

const keep=(list:MyChange[])=>{try{playerStore.setItem(changesKey,JSON.stringify(list))}catch{/* Without storage there is nobody to tell. */}}
export const rememberChange=(change:MyChange)=>keep(changesOf([change,...savedChanges()]))
export const markSeen=(r:string)=>keep(savedChanges().map(c=>c.r===r?{...c,seen:true}:c))

/** Joins the account's list with the one on this device. */
export function restoreChanges(member:string,value:unknown){
  const all=changesOf([...read(member),...changesOf(value)])
  if(all.length)writeSave(changesKey,JSON.stringify(all),member)
}

export async function receiptOf(code:string){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))
  return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')
}

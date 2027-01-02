import {insideShell} from './appShell.ts'

export const home='https://mistoua.com'
const legacy='https://www.vltansky.com'
export const peer=globalThis.location?.origin===home?legacy:home
export const bridge='/zp/restore.html'
const visited='zp-bridge-attempt'
export const pending='zp-bridge-return'
export const result='zp-bridge-result'
export const nonce=/^[a-f0-9-]{36}$/
export const supported=()=>[home,legacy].includes(location.origin)&&window===window.top&&!insideShell()
export const challenge=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),byte=>byte.toString(16).padStart(2,'0')).join('')
export async function identity(){
  const reply=await fetch('/api/zp/account/identity',{cache:'no-store',signal:AbortSignal.timeout(6500)})
  if(!reply.ok)throw Error('Unavailable')
  const {member}=await reply.json()
  if(member!==null&&(typeof member!=='string'||!nonce.test(member)))throw Error('Unknown player')
  return member as string|null
}

export function skipAutomatic(){
  try{localStorage.setItem(visited,'done')}catch{/* Storage may be disabled. */}
}

export async function firstVisit(){
  if(!supported()||window.opener||navigator.webdriver||!crypto.randomUUID||!AbortSignal.timeout)return false
  const query=new URLSearchParams(location.search)
  if(['account','qa','reference','benchmark','telemetry','survey','inspect'].some(key=>query.has(key)))return false
  try{
    // Existing players must never be bounced out of a running game or
    // silently signed back in after logging out. They can restore explicitly.
    if(localStorage.getItem(visited)||localStorage.getItem('zp-played')||localStorage.getItem('zp-wix-last-player')||
      localStorage.getItem('zp-stats')||sessionStorage.getItem(pending))return false
    const verifier=crypto.randomUUID()
    skipAutomatic()
    if(await identity()||document.visibilityState==='hidden')return false
    const hash=await challenge(verifier)
    sessionStorage.setItem(pending,JSON.stringify({verifier,back:location.href,at:Date.now()}))
    location.assign(peer+bridge+'#give.'+hash)
    return true
  }catch{return false}
}

export function manualMove(){
  // Leave the game first so its pagehide save completes before the merge.
  try{
    if(!supported())return
    const verifier=crypto.randomUUID()
    sessionStorage.setItem(pending,JSON.stringify({verifier,back:location.href,at:Date.now(),manual:true}))
    skipAutomatic()
    location.assign(bridge+'#begin')
  }catch{location.assign(bridge+'#unavailable')}
}

import {insideAndroidApp,insideShell} from './appShell.ts'

export const home='https://mistoua.com'
const legacy='https://www.vltansky.com'
export const peer=globalThis.location?.origin===home?legacy:home
export const bridge='/zp/restore.html'
const visited='zp-bridge-attempt'
export const pending='zp-bridge-return'
export const result='zp-bridge-result'
export const nonce=/^[a-f0-9-]{36}$/
// Android's trusted activity shares Chrome's storage but only verifies the
// original site. A cross-origin navigation would open the browser toolbar.
const installedAndroid=()=>insideAndroidApp()||/Android/i.test(navigator.userAgent)&&matchMedia('(display-mode: standalone)').matches
export const supported=()=>[home,legacy].includes(location.origin)&&window===window.top&&!insideShell()&&!installedAndroid()
export const challenge=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),byte=>byte.toString(16).padStart(2,'0')).join('')
export async function identity(){
  // Only retry reads. Replaying a consumed handoff could hide a successful claim.
  try{return await identify()}catch{return identify()}
}
async function identify(){
  const reply=await fetch('/api/zp/account/identity',{cache:'no-store',signal:AbortSignal.timeout(6500)})
  if(!reply.ok)throw Error('Unavailable')
  const {member}=await reply.json()
  if(member!==null&&(typeof member!=='string'||!nonce.test(member)))throw Error('Unknown player')
  return member as string|null
}

// A WebKit return can lose tab storage. Keep one bounded fallback per origin,
// matched to the returning challenge. The verifier never goes into a URL.
const fallback='zp-bridge-resume'
export function remember(verifier:string,manual=false,back=location.href,retried=false){
  const value=JSON.stringify({verifier,back,at:Date.now(),manual,retried})
  sessionStorage.setItem(pending,value)
  try{localStorage.setItem(fallback,value)}catch{/* Tab storage still works. */}
}
export async function resume(hash?:string){
  const tab=sessionStorage.getItem(pending)
  const saved=localStorage.getItem(fallback)
  const value=tab??(hash?saved:null)
  const entry=JSON.parse(value??'null')
  if(!entry)throw Error('missing')
  if(!nonce.test(entry.verifier)||Date.now()-entry.at>180000)throw Error('expired')
  if(hash&&await challenge(entry.verifier)!==hash)throw Error('mismatch')
  if(hash&&value===saved)localStorage.removeItem(fallback)
  return entry
}

export function skipAutomatic(){
  try{localStorage.setItem(visited,'logout')}catch{/* Storage may be disabled. */}
}

export function canRecover(){
  try{return supported()&&location.origin===home&&['retry','photos','logout','done'].includes(localStorage.getItem(visited)??'')}
  catch{return false}
}

export function finishMove(state:'retry'|'photos'|'complete'|'empty'){
  try{localStorage.setItem(visited,state)}catch{/* The original is still available. */}
}

export async function firstVisit(){
  if(!supported()||navigator.webdriver)return false
  const url=new URL(location.href),query=url.searchParams
  if(['account','qa','reference','benchmark','telemetry','survey','inspect','legacy'].some(key=>query.has(key)))return false
  if(location.origin===legacy){
    // Preserve invitations and camera hashes. Only the destination may create
    // the verifier, so the source never receives a reusable login credential.
    const target=new URL(home)
    target.search=url.search
    target.hash=url.hash
    target.searchParams.set('fromZp','1')
    location.replace(target.href)
    return true
  }
  const moving=query.has('fromZp')
  if(moving){
    query.delete('fromZp')
    history.replaceState(history.state,'',url.href)
  }
  try{
    const state=localStorage.getItem(visited)
    if(state==='logout'||state==='complete'||state==='photos'||(!moving&&state==='empty'))return false
    if(!moving&&state!=='retry'&&(state==='done'||localStorage.getItem('zp-played')||
        localStorage.getItem('zp-wix-last-player')||localStorage.getItem('zp-stats')))return false
    if(window.opener||!crypto.randomUUID||!AbortSignal.timeout){finishMove('retry');return false}
    const verifier=crypto.randomUUID()
    const hash=await challenge(verifier)
    remember(verifier)
    finishMove('retry')
    location.replace(peer+bridge+'#give.'+hash)
    return true
  }catch{finishMove('retry');return false}
}

export function manualMove(){
  // Leave the game first so its pagehide save completes before the merge.
  try{
    if(!supported())return
    const verifier=crypto.randomUUID()
    remember(verifier,true)
    location.assign(bridge+'#begin')
  }catch{location.assign(bridge+'#unavailable')}
}

import {withoutAccounts} from './appShell.ts'

const scopeKey='zp-wix-player'
// The account this browser used last. A new tab starts under it, because finding
// the Wix login only while the city loads would reload the page half way.
const lastKey='zp-wix-last-player'
export const playerSaveChanged='zp-player-save-changed'
export const homeKey='zp-home'
export const pending='zp-pending-save'
export const titleKey='zp-title'
export const chosenCarKey='zp-account-car'

function sessionScope(){
  if(!__ZP_WIX_ACCOUNT__)return null
  try{
    const own=sessionStorage.getItem(scopeKey)
    if(own)return own
    const last=localStorage.getItem(lastKey)
    // Bind the tab now: another tab may sign in to a different account later.
    if(last)sessionStorage.setItem(scopeKey,last)
    return last
  }catch{return null}
}

/** The next tab opens under this account, or as a guest after signing out. */
export function rememberMember(member:string|null){
  try{
    if(member)localStorage.setItem(lastKey,member)
    else localStorage.removeItem(lastKey)
  }catch{/* Without storage a new tab finds the account while it loads. */}
}

declare const __ZP_WIX_ACCOUNT__:boolean
declare const __ZP_WIX_HOSTED__:boolean
export const hostedAccounts=typeof __ZP_WIX_HOSTED__!=='undefined'&&__ZP_WIX_HOSTED__&&!withoutAccounts()
export const accountPath=hostedAccounts?'/api/zp/account':'/zp/__account'
export const accountsEnabled=typeof __ZP_WIX_ACCOUNT__!=='undefined'&&__ZP_WIX_ACCOUNT__&&!withoutAccounts()
export const saveScope=accountsEnabled?sessionScope():null

export function nextSaveScope(member:string|null){
  // Progress objects load once per page. Switch scope with the following reload,
  // so an object holding guest progress can never write into the member's save.
  if(member)sessionStorage.setItem(scopeKey,member)
  else sessionStorage.removeItem(scopeKey)
  rememberMember(member)
}

/** The login ended by itself. Signing out clears this note first, in every tab. */
export function loginEnded(){
  try{return !!saveScope&&localStorage.getItem(lastKey)===saveScope}catch{return false}
}

function scopedKey(key:string,member:string|null){
  return member?'zp-member:'+member+':'+key:key
}

export const readSave=(key:string,member=saveScope)=>localStorage.getItem(scopedKey(key,member))
let forgotten:string|undefined
export function writeSave(key:string,value:string,member=saveScope){
  if(!member||member!==forgotten)localStorage.setItem(scopedKey(key,member),value)
}

/** Clears a deleted account from this browser. The game still saves on its way out, so later writes are dropped. */
export function forgetMember(member:string){
  forgotten=member
  const prefix=scopedKey('',member)
  for(const key of Object.keys(localStorage))if(key.startsWith(prefix))localStorage.removeItem(key)
}

export function pendingKeys(member:string){
  return new Set(readSave(pending,member)?.split(',').filter(Boolean))
}

export function markPending(member:string,key:string){
  writeSave(pending,[...pendingKeys(member).add(key)].join(','),member)
}

export const playerStore={
  getItem:readSave,
  setItem(key:string,value:string){
    writeSave(key,value)
    // A player may change home before the lazy account code attaches its listener.
    if(saveScope){
      markPending(saveScope,key)
      window.dispatchEvent(new CustomEvent(playerSaveChanged,{detail:key}))
    }
  },
}

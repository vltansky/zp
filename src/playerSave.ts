const scopeKey='zp-wix-player'
export const playerSaveChanged='zp-player-save-changed'
export const homeKey='zp-home'
export const pending='zp-pending-save'
export const titleKey='zp-title'
export const chosenCarKey='zp-account-car'

function sessionScope(){
  if(!__ZP_WIX_ACCOUNT__)return null
  try{return sessionStorage.getItem(scopeKey)}catch{return null}
}

declare const __ZP_WIX_ACCOUNT__:boolean
declare const __ZP_WIX_HOSTED__:boolean
export const hostedAccounts=typeof __ZP_WIX_HOSTED__!=='undefined'&&__ZP_WIX_HOSTED__
export const accountPath=hostedAccounts?'/api/zp/account':'/zp/__account'
export const accountsEnabled=typeof __ZP_WIX_ACCOUNT__!=='undefined'&&__ZP_WIX_ACCOUNT__
export const saveScope=accountsEnabled?sessionScope():null

export function nextSaveScope(member:string|null){
  // Progress objects load once per page. Switch scope with the following reload,
  // so an object holding guest progress can never write into the member's save.
  if(member)sessionStorage.setItem(scopeKey,member)
  else sessionStorage.removeItem(scopeKey)
}

function scopedKey(key:string,member:string|null){
  return member?'zp-member:'+member+':'+key:key
}

export const readSave=(key:string,member=saveScope)=>localStorage.getItem(scopedKey(key,member))
export const writeSave=(key:string,value:string,member=saveScope)=>localStorage.setItem(scopedKey(key,member),value)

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

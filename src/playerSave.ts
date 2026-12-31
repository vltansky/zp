const scopeKey='zp-wix-player'
export const playerSaveChanged='zp-player-save-changed'
export const titleKey='zp-title'
export const chosenCarKey='zp-account-car'

function sessionScope(){
  if(!__ZP_WIX_ACCOUNT__)return null
  try{return sessionStorage.getItem(scopeKey)}catch{return null}
}

declare const __ZP_WIX_ACCOUNT__:boolean
declare const __ZP_WIX_HOSTED__:boolean
export const hostedAccounts=typeof __ZP_WIX_HOSTED__!=='undefined'&&__ZP_WIX_HOSTED__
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

export const playerStore={
  getItem:readSave,
  setItem(key:string,value:string){
    writeSave(key,value)
    if(saveScope)window.dispatchEvent(new CustomEvent(playerSaveChanged,{detail:key}))
  },
}

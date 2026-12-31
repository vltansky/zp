import {avatarKey} from './accountAvatar.ts'
import {readProgress,type AccountProgress} from './accountProgress.ts'
import {titleKey,chosenCarKey,playerSaveChanged,readSave,saveScope,writeSave} from './playerSave.ts'
import type {AccountProfile} from './accountEntry.ts'

const pending='zp-pending-save'
export function pendingKeys(member:string){
  return new Set(readSave(pending,member)?.split(',').filter(Boolean))
}

export function markPending(member:string,key:string){
  writeSave(pending,[...pendingKeys(member).add(key)].join(','),member)
}

type Change={profile:Partial<AccountProfile>;progress?:AccountProgress}
export function startSync(send:(change:Change)=>Promise<unknown>,failure:(error:unknown)=>void){
  const member=saveScope
  if(!member)return
  let timer=0
  let running:Promise<void>|undefined
  let revision=0
  const schedule=(delay:number)=>{
    clearTimeout(timer)
    timer=window.setTimeout(()=>void flush(),delay)
  }
  // Keep the member's pending keys across redirects until Wix acknowledges the
  // write. Serialize requests so an older name cannot overwrite a newer edit.
  function flush():Promise<void>{
    if(running)return running
    const keys=pendingKeys(member!)
    if(!keys.size)return Promise.resolve()
    const version=revision
    const profile:Partial<AccountProfile>={}
    if(keys.delete('zp-nick'))profile.nickname=readSave('zp-nick')??''
    if(keys.delete(titleKey))profile.title=readSave(titleKey)??''
    if(keys.delete(avatarKey))profile.avatar=readSave(avatarKey)??''
    if(keys.delete(chosenCarKey))profile.car=readSave(chosenCarKey)??''
    running=send({profile,...(keys.size?{progress:readProgress(member!)}:{})}).then(()=>{
      if(version===revision)writeSave(pending,'')
      else schedule(0)
    }).catch(error=>{
      failure(error)
      schedule(15000)
    }).finally(()=>{running=undefined})
    return running
  }
  window.addEventListener(playerSaveChanged,event=>{
    markPending(member,(event as CustomEvent<string>).detail)
    revision++
    schedule(700)
  })
  window.addEventListener('pagehide',flush)
  window.addEventListener('online',flush)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush()})
  schedule(700)
  return flush
}

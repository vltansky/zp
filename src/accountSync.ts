import {avatarKey} from './accountAvatar.ts'
import {readProgress,type AccountProgress} from './accountProgress.ts'
import {savedSpawnChoice,spawnKey} from './spawnChoice.ts'
import {savedHome} from './homeSave.ts'
import {savedVisit,visitKey} from './lastVisit.ts'
import {pending,pendingKeys,homeKey,titleKey,chosenCarKey,playerSaveChanged,readSave,saveScope,writeSave} from './playerSave.ts'
import type {AccountProfile} from './accountEntry.ts'

export {markPending,pendingKeys} from './playerSave.ts'

type Change={profile:Partial<AccountProfile>;progress?:AccountProgress}
let paused=false
/** No saves leave this tab while its account is being deleted. */
export const pauseSync=(on:boolean)=>{paused=on}

export function startSync(send:(change:Change)=>Promise<unknown>,failure:(error:unknown)=>void){
  const member=saveScope
  if(!member)return
  let timer=0
  let running:Promise<void>|undefined
  let revision=0,failures=0
  const schedule=(delay:number)=>{
    clearTimeout(timer)
    timer=window.setTimeout(()=>void flush(),delay)
  }
  // Keep the member's pending keys across redirects until Wix acknowledges the
  // write. Serialize requests so an older name cannot overwrite a newer edit.
  function flush():Promise<void>{
    if(running)return running
    if(paused)return Promise.resolve()
    const keys=pendingKeys(member!)
    if(!keys.size)return Promise.resolve()
    const version=revision
    const profile:Partial<AccountProfile>={}
    if(keys.delete('zp-nick'))profile.nickname=readSave('zp-nick')??''
    if(keys.delete(spawnKey))profile.spawn=savedSpawnChoice()??null
    if(keys.delete(homeKey))profile.home=savedHome()??null
    if(keys.delete(visitKey))profile.last=savedVisit()
    if(keys.delete(titleKey))profile.title=readSave(titleKey)??''
    if(keys.delete(avatarKey))profile.avatar=readSave(avatarKey)??''
    if(keys.delete(chosenCarKey))profile.car=readSave(chosenCarKey)??''
    running=send({profile,...(keys.size?{progress:readProgress(member!)}:{})}).then(()=>{
      failures=0
      if(version===revision)writeSave(pending,'')
      else schedule(0)
    }).catch(error=>{
      // Re-read pending changes on retry. A brief disconnect should not
      // interrupt play and a long outage should only warn once.
      failures++
      if(failures===2)failure(error)
      schedule(failures===1?1500:15000)
    }).finally(()=>{running=undefined})
    return running
  }
  window.addEventListener(playerSaveChanged,()=>{
    revision++
    schedule(700)
  })
  window.addEventListener('pagehide',flush)
  window.addEventListener('online',flush)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush()})
  schedule(700)
  return flush
}

import {avatarKey} from './accountAvatar.ts'
import {readProgress,type AccountProgress} from './accountProgress.ts'
import {savedSpawnChoice,spawnKey} from './spawnChoice.ts'
import {savedHome} from './homeSave.ts'
import {savedVisit,visitKey} from './lastVisit.ts'
import {pendingLook} from './carLook.ts'
import {changesKey,savedChanges} from './myChanges.ts'
import {pending,pendingKeys,homeKey,titleKey,chosenCarKey,playerSaveChanged,readSave,saveScope,writeSave} from './playerSave.ts'
import type {AccountProfile} from './accountEntry.ts'

export {markPending,pendingKeys} from './playerSave.ts'

type Change={profile:Partial<AccountProfile>;progress?:AccountProgress}
let paused=false
/** No saves leave this tab while its account is being deleted. */
export const pauseSync=(on:boolean)=>{paused=on}

/** The server answered, and asking again will give the same answer. */
export class RefusedSave extends Error{
  readonly status:number
  constructor(status:number,message?:string){super(message);this.status=status}
}
const lasting=(error:unknown):error is RefusedSave=>error instanceof RefusedSave&&[401,409,410].includes(error.status)

// One lost request is no news: the save waits in this browser and goes again at once.
// A longer outage is told once, and the attempts grow rarer: every browser asking
// every 15 seconds would keep a busy site busy.
const firstRetry=1500,secondRetry=15000,lastRetry=300000
// Play time changes twice a minute. Alone it can wait, and it always leaves with the tab.
const statsKey='zp-stats',statsDelay=120000

export function startSync(send:(change:Change)=>Promise<unknown>,failure:(error:unknown)=>void){
  const member=saveScope
  if(!member)return
  let timer=0
  let running:Promise<void>|undefined
  let revision=0
  let failures=0
  let due=Infinity
  const schedule=(delay:number)=>{
    clearTimeout(timer)
    due=performance.now()+delay
    timer=window.setTimeout(()=>void flush(),delay)
  }
  // Players who lost the site together must not all come back in the same second.
  const retry=()=>failures===1?firstRetry:failures<4?secondRetry:
    Math.min(lastRetry,secondRetry*2**(failures-3))*(.75+Math.random()/2)
  // Keep the member's pending keys across redirects until Wix acknowledges the
  // write. Serialize requests so an older name cannot overwrite a newer edit.
  function flush():Promise<void>{
    if(running)return running
    if(paused)return Promise.resolve()
    const keys=pendingKeys(member!)
    if(!keys.size)return Promise.resolve()
    clearTimeout(timer)
    due=Infinity
    const version=revision
    const profile:Partial<AccountProfile>={}
    if(keys.delete('zp-nick'))profile.nickname=readSave('zp-nick')??''
    if(keys.delete(spawnKey))profile.spawn=savedSpawnChoice()??null
    if(keys.delete(homeKey))profile.home=savedHome()??null
    if(keys.delete(visitKey))profile.last=savedVisit()
    if(keys.delete(changesKey))profile.changes=savedChanges()
    if(keys.delete(titleKey))profile.title=readSave(titleKey)??''
    if(keys.delete(avatarKey))profile.avatar=readSave(avatarKey)??''
    if(keys.delete(chosenCarKey))profile.car=readSave(chosenCarKey)??''
    const look=pendingLook(keys)
    if(look)profile.look=look
    running=send({profile,...(keys.size?{progress:readProgress(member!)}:{})}).then(()=>{
      failures=0
      if(version===revision)writeSave(pending,'')
      else schedule(700)
    }).catch(error=>{
      failures++
      if(failures===(lasting(error)?1:2))failure(error)
      schedule(lasting(error)?lastRetry:retry())
    }).finally(()=>{running=undefined})
    return running
  }
  window.addEventListener(playerSaveChanged,event=>{
    revision++
    // While the site fails, a new discovery joins the waiting attempt.
    if(failures)return
    const delay=(event as CustomEvent<string>).detail===statsKey?statsDelay:700
    if(performance.now()+delay<due||delay===700)schedule(delay)
  })
  window.addEventListener('pagehide',flush)
  window.addEventListener('online',flush)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush()})
  schedule(700)
  return flush
}

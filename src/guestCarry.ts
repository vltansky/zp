import {mergeProgress,readProgress,storeProgress} from './accountProgress.ts'
import {homeKey,markPending,readSave,writeSave} from './playerSave.ts'
import {spawnKey} from './spawnChoice.ts'

// What a guest set up on this device goes along when they sign in, so signing in never
// takes the tuning off the car. The guest's own save stays as it was.
const style=/^zp-(tuning|plan)-[a-z0-9]{1,20}$/
const marks=['zp-plate-digits','zp-public-plate','zp-district','zp-finish-seen']

/** `fresh` is an account made just now: it has nothing yet, so the guest's progress and places go too. */
export function carryGuest(member:string,fresh:boolean){
  const give=(key:string,share:boolean)=>{
    const value=readSave(key,null)
    if(value===null||readSave(key,member)!==null)return
    writeSave(key,value,member)
    if(share)markPending(member,key)
  }
  for(const key of Object.keys(localStorage))if(style.test(key))give(key,key.startsWith('zp-tuning-'))
  for(const key of marks)give(key,false)
  if(!fresh)return
  for(const key of [homeKey,spawnKey])give(key,true)
  const guest=readProgress(null)
  storeProgress(member,mergeProgress(readProgress(member),guest))
  for(const key of Object.keys(guest))markPending(member,key)
}

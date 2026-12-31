import {avatarKey,validAvatar} from './accountAvatar.ts'
import {portrait} from './accountCard.ts'
import type {AccountProfile} from './accountEntry.ts'
import {markPending,pendingKeys} from './accountSync.ts'
import {nickname} from './playerProfile.ts'
import {readSave,writeSave} from './playerSave.ts'

export type Defaults={nickname?:string;photo?:string}

// Fetch once without credentials and keep only the same small JPEG as a manual upload.
async function googlePhoto(source:string){
  try{
    const url=new URL(source)
    if(url.protocol!=='https:'||url.port||url.username||url.password||
      !/^(lh[0-9]+\.googleusercontent\.com|static\.wixstatic\.com)$/.test(url.hostname))return
    const response=await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3500)})
    if(!response.ok||Number(response.headers.get('Content-Length'))>10*1024*1024)return
    const value=await portrait(await response.blob())
    if(validAvatar(value))return value
  }catch{/* A missing or expired provider photo must never prevent sign-in. */}
}

export async function seedProfile(member:string,profile:AccountProfile|undefined,typed:string,defaults?:Defaults){
  // A pending edit (including clearing a name) belongs to this member and wins
  // over both the last cloud snapshot and the provider's suggestion.
  function seed(key:string,value:string|undefined){
    if(!value||pendingKeys(member).has(key))return
    writeSave(key,value,member)
    markPending(member,key)
  }
  if(!profile?.nickname)seed('zp-nick',typed||readSave('zp-nick',member)||nickname(defaults?.nickname))
  if(!profile?.avatar&&defaults?.photo&&!pendingKeys(member).has(avatarKey)){
    seed(avatarKey,readSave(avatarKey,member)||await googlePhoto(defaults.photo))
  }
}

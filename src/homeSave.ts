import type {Point} from './types.ts'
import {restoreVisit} from './lastVisit.ts'
import {restoreSpawnChoice,savedSpawnChoice,type SpawnChoice} from './spawnChoice.ts'
import type {Session} from './playerAccount.ts'
import {restoreLook} from './carLook.ts'
import {accountPath,homeKey,pendingKeys,playerStore,readSave,saveScope,writeSave} from './playerSave.ts'

export type Home={p:Point;target:Point}

function point(value:unknown):value is Point{
  return Array.isArray(value)&&value.length===2&&value.every(n=>Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER)
}

// Persist only the pose, never an address, name, or other map metadata.
// The world resolves walkability and bounds against the currently loaded city.
export function homePose(value:unknown):Home|undefined{
  if(!value||typeof value!=='object'||!('p' in value)||!('target' in value))return
  const {p,target}=value
  if(!point(p)||!point(target)||p[0]===target[0]&&p[1]===target[1])return
  return {p:[...p],target:[...target]}
}

export function savedHome():Home|undefined{
  try{return homePose(JSON.parse(readSave(homeKey)??'null'))}catch{return}
}

export function saveHome(value:Home|null):void{
  const pose=homePose(value)
  if(value!==null&&!pose)throw new Error('Invalid home position')
  playerStore.setItem(homeKey,JSON.stringify(pose??null))
}

export function hasHomeScope():boolean{
  if(saveScope||savedHome())return true
  const choice=savedSpawnChoice()
  return !!choice&&choice.kind!=='default'
}

export function restoreHome(member:string,value:unknown){
  // A clear made offline is pending too. An older cloud snapshot cannot undo it.
  if(pendingKeys(member).has(homeKey))return
  const raw=JSON.stringify(homePose(value)??null)
  if(raw!==(readSave(homeKey,member)??'null'))writeSave(homeKey,raw,member)
}

let opening:Promise<Session|undefined>|undefined

// Start the account read alongside the map. The normal account startup consumes
// the same response once, without loading the full account UI in the launcher.
export function takeOpeningSession(){
  const session=opening
  opening=undefined
  return session
}

export async function initialSpawn():Promise<{home?:Home;choice?:SpawnChoice}>{
  const local=()=>({home:savedHome(),choice:savedSpawnChoice()})
  if(!saveScope)return local()
  try{
    opening??=fetch(accountPath+'/session',{
      headers:{'X-ZP-Member':saveScope},signal:AbortSignal.timeout(5000),
    }).then(response=>response.ok?response.json():undefined).catch(()=>undefined)
    const session=await opening
    if(session){
      if(session.member!==saveScope)return {}
      // A confirmed member without a profile has no authoritative cloud values yet.
      if(!session.profile)return local()
      restoreSpawnChoice(saveScope,session.profile?.spawn)
      restoreHome(saveScope,session.profile?.home)
      restoreVisit(saveScope,session.profile?.last)
      restoreLook(saveScope,session.profile?.look)
    }
  }catch{/* Offline or storage unavailable. Only this tab's scoped save is eligible. */}
  return local()
}

import {pendingKeys,playerStore,readSave,writeSave} from './playerSave.ts'
import type {Point} from './types.ts'

export type SpawnChoice={kind:'default'}|{kind:'random'}|{kind:'place';id:string}|{kind:'point';p:Point}
export const spawnKey='zp-spawn-choice'

// A private point has no address or label in storage. The game checks place
// availability and resolves the closest safe position against the loaded city.
export function spawnChoice(value:unknown):SpawnChoice|undefined{
  if(!value||typeof value!=='object'||!('kind' in value))return
  const {kind}=value
  if(kind==='default'||kind==='random')return {kind}
  if(kind==='place'&&'id' in value&&typeof value.id==='string'&&/^[a-z0-9-]{1,48}$/.test(value.id)){
    return {kind,id:value.id}
  }
  if(kind==='point'&&'p' in value){
    const {p}=value
    if(Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER)){
      return {kind,p:[p[0],p[1]]}
    }
  }
}

export function savedSpawnChoice():SpawnChoice|undefined{
  try{return spawnChoice(JSON.parse(readSave(spawnKey)??'null'))}catch{return}
}

export function saveSpawnChoice(value:SpawnChoice|null){
  const choice=spawnChoice(value)
  if(value!==null&&!choice)throw new Error('Invalid spawn choice')
  playerStore.setItem(spawnKey,JSON.stringify(choice??null))
}

export function restoreSpawnChoice(member:string,value:unknown){
  // A delayed session response cannot undo an unsent choice or removal.
  if(pendingKeys(member).has(spawnKey))return
  const raw=JSON.stringify(spawnChoice(value)??null)
  if(raw!==(readSave(spawnKey,member)??'null'))writeSave(spawnKey,raw,member)
}

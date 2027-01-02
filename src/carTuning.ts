import {parkedAt} from './tuningGarages.ts'
import {carIndex} from './carChoice.ts'
import type {Player} from './motion.ts'
import {own} from './roleBadge.ts'
import {vipOpen} from './vipCars.ts'
import {factory} from './palette.ts'
import {readSave} from './playerSave.ts'
import {saveTuning,tuningKey} from './carLook.ts'
import {activeSeconds} from './playRewards.ts'
import {validTuning,needsVip,withoutVip} from './tuning.ts'

// A renewed pass is a different signed string. Cache its deadline so the
// car and network frames never parse the badge on every draw.
let checked='',deadline=0
export function hasVipFinishPass(){
  if(checked!==own.badge){
    checked=own.badge
    deadline=vipOpen()?Number(checked.split('.')[1]):0
  }
  return deadline>Date.now()
}
const choices=new Map<number,number>()
const key=(index:number)=>tuningKey(factory[index][0])
// Read once per selected car. The garage and relay sample these values every
// frame, so neither storage nor parsing the player's stats belongs there.
export function tuningOf(index:number){
  const code=choices.get(index)??0
  return needsVip(code)&&!hasVipFinishPass()?withoutVip(code):code
}
export function loadTuning(index:number,seconds=activeSeconds()){
  let raw:string|null
  try{raw=readSave(key(index))}catch{return tuningOf(index)}
  const code=Number(raw)
  choices.set(index,validTuning(code,seconds,true)?code:0)
  return tuningOf(index)
}
export function applyTuning(index:number,code:number,driver:Pick<Player,'model'|'borrowed'|'x'|'z'|'speed'|'side'|'drive'|'trip'|'ride'>){
  if(!parkedAt(driver)||carIndex(driver)!==index)return false
  if(!validTuning(code,activeSeconds(),hasVipFinishPass()))return false
  try{
    saveTuning(factory[index][0],code)
    if(readSave(key(index))!==String(code))return false
  }catch{return false}
  choices.set(index,code)
  window.dispatchEvent(new Event('zp-style-changed'))
  return true
}

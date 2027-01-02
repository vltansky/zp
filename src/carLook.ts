import {markPending,pendingKeys,playerSaveChanged,playerStore,readSave,saveScope,writeSave} from './playerSave.ts'

// How a player's cars look: what the garage fitted and the chosen colours. Both stay on
// the device for everyone, and a signed-in player finds them on another device too.
export type CarLook={tuning?:{[car:string]:number};colours?:{[car:string]:string}}
const tuningPrefix='zp-tuning-',planPrefix='zp-plan-',coloursKey='zp-car-colours'
const car=/^[a-z0-9]{1,20}$/,most=60
export const tuningKey=(name:string)=>tuningPrefix+name
/** Chosen in the menu, not fitted yet. Only this device needs it. */
export const planKey=(name:string)=>planPrefix+name
const rows=(value:unknown):[string,unknown][]=>value&&typeof value==='object'&&!Array.isArray(value)?
  Object.entries(value).filter(([name])=>car.test(name)).slice(0,most):[]

/** Takes only known fields. The account server uses it too. */
export function lookOf(value:unknown):CarLook|undefined{
  if(!value||typeof value!=='object')return
  const {tuning,colours}=value as Record<string,unknown>
  const fitted=rows(tuning).filter((row):row is [string,number]=>Number.isInteger(row[1])&&(row[1] as number)>=0&&(row[1] as number)<256)
  const painted=rows(colours).filter((row):row is [string,string]=>typeof row[1]==='string'&&/^[a-z]{1,20}$/.test(row[1]))
  const look:CarLook={}
  if(fitted.length)look.tuning=Object.fromEntries(fitted)
  // An empty list says that every car went back to the factory colour.
  if(colours&&typeof colours==='object')look.colours=Object.fromEntries(painted)
  return look.tuning||look.colours?look:undefined
}

/** Each device sends only the cars it changed, so the rest must survive. */
export function mergeLook(old:unknown,change:unknown){
  const a=lookOf(old),b=lookOf(change)
  return lookOf({tuning:{...a?.tuning,...b?.tuning},colours:b?.colours??a?.colours})
}

const savedColours=()=>{
  const text=localStorage.getItem(coloursKey)
  try{return text===null?undefined:lookOf({colours:JSON.parse(text)})?.colours}catch{return}// Edited by hand.
}
export function saveTuning(name:string,code:number){playerStore.setItem(tuningKey(name),String(code))}
/** Colours belong to the device. An account only carries them to the next one. */
export function saveColours(all:{[car:string]:string}){
  const text=JSON.stringify(all)
  if(localStorage.getItem(coloursKey)===text)return
  localStorage.setItem(coloursKey,text)
  if(!saveScope)return
  markPending(saveScope,coloursKey)
  window.dispatchEvent(new CustomEvent(playerSaveChanged,{detail:coloursKey}))
}

/** Takes the cars out of the waiting keys and returns what the account should learn. */
export function pendingLook(keys:Set<string>,member=saveScope):CarLook|undefined{
  const tuning:CarLook['tuning']={}
  for(const key of [...keys])if(key.startsWith(tuningPrefix)){
    keys.delete(key)
    tuning[key.slice(tuningPrefix.length)]=Number(readSave(key,member))||0
  }
  return lookOf({tuning,...(keys.delete(coloursKey)?{colours:savedColours()}:{})})
}

/** True when a car on this device looks different now. */
export function restoreLook(member:string,value:unknown){
  const look=lookOf(value),pending=pendingKeys(member)
  let changed=false
  for(const [name,code] of Object.entries(look?.tuning??{})){
    const key=tuningKey(name)
    if(pending.has(key)||readSave(key,member)===String(code))continue
    writeSave(key,String(code),member)
    changed=true
  }
  // Cars tuned before the account could keep them go there now.
  const own=`zp-member:${member}:${tuningPrefix}`
  for(const key of Object.keys(localStorage))if(key.startsWith(own)){
    const name=key.slice(own.length)
    if(look?.tuning?.[name]===undefined&&Number(localStorage.getItem(key))>0)markPending(member,tuningKey(name))
  }
  if(localStorage.getItem(coloursKey)===null){
    if(look?.colours){
      localStorage.setItem(coloursKey,JSON.stringify(look.colours))
      changed=true
    }
  }else if(!look?.colours)markPending(member,coloursKey)
  return changed
}

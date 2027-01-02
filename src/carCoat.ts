import {activeSeconds,unlimited} from './playRewards.ts'
import {carIndex} from './carChoice.ts'
import {saveColours} from './carLook.ts'
import {colours,coloursKey,factory,readColours} from './palette.ts'
import type {StreetCar} from './takeCar.ts'

// Car paint selection and storage, kept separate from Three.js material
// cloning in carPaint.ts so UI and multiplayer code avoid carFinish.ts.
export {colours,factory,readColours} from './palette.ts'

type Driver={model:number;borrowed?:StreetCar;coat?:number}
let kept:{[car:string]:string}|undefined,keptAll=false
const saved=()=>{
  // The pass arrives after the first frames. Read again, or an administrator's paint stays dropped.
  if(kept&&keptAll===unlimited())return kept
  keptAll=unlimited()
  try{
    kept=readColours(localStorage.getItem(coloursKey),localStorage.getItem('zp-purse'))
    // Paint preferences are device-wide, but unlocks belong to the active save.
    const seconds=activeSeconds()
    for(const [key,id] of Object.entries(kept))if((colours.find(c=>c.id===id)?.seconds??0)>seconds)delete kept[key]
  }catch{kept={}}// Blocked storage: lives until the page closes.
  return kept
}
/** The colour of the car at hand as a place in `colours` from one, 0 for the factory's. */
export function coatOf(p:Driver){
  if(p.borrowed&&!p.borrowed.selected)return p.borrowed.coat??0
  if(p.coat!==undefined)return p.coat
  const id=saved()[factory[carIndex(p)]?.[0]]
  return id?colours.findIndex(c=>c.id===id)+1:0
}
export const hexOf=(n:number)=>colours[n-1]?.hex
export function setCoat(p:Driver,n:number){
  if((colours[n-1]?.seconds??0)>activeSeconds())return
  // A car taken in the street keeps its colour until it is left behind.
  if(p.borrowed&&!p.borrowed.selected){p.borrowed.coat=n;return}
  p.coat=undefined
  const all=saved(),key=factory[carIndex(p)][0]
  if(n)all[key]=colours[n-1].id
  else delete all[key]
  try{saveColours(all)}catch{}// Full or revoked storage.
}

import {at,troupeStands} from './khortytsia/plans/horseTheatre.ts'
import type {Point} from './types.ts'

// «Посвята в козаки» was part of the show of the Khortytsia horse theatre
// (programme on zp.vgorode.ua, September 2015). Here the otaman at the gate
// takes the player in: hat, moustache, white shirt, red trousers and sash.
const store='zp-cossack'
export const otaman:Point=at(...troupeStands[0])
export const guard:Point=at(...troupeStands[1])
const reach=3.4
let worn:boolean|undefined
const kept=()=>{try{return localStorage.getItem(store)==='1'}catch{return false}}
export const isCossack=()=>worn??=kept()
export const byOtaman=(p:{x:number;z:number;drive:boolean;trip?:unknown})=>
  !p.drive&&!p.trip&&Math.hypot(p.x-otaman[0],p.z-otaman[1])<reach
/** Puts the costume on or takes it off and says which. */
export function rite(){
  worn=!isCossack()
  try{localStorage.setItem(store,worn?'1':'0')}catch{/* It stays for this visit. */}
  return worn
}

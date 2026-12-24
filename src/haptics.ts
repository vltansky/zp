import {clamp} from './geography.ts'
import {rumble,type PadState} from './gamepad.ts'

// A crash in the hands: both motors of the pad, or the phone's own. Browsers
// without either, iOS Safari among them, simply have nothing to call.
const key='zp-haptics'
export function savedHaptics(){
  try{return localStorage.getItem(key)!=='0'}
  catch{return true}// Storage may be unavailable.
}
export function saveHaptics(on:boolean){
  try{localStorage.setItem(key,on?'1':'0')}catch{/* Keep the choice for this tab. */}
}
export function crashPulse(strength:number){
  const k=clamp(strength/20,0,1)
  return {duration:Math.round(90+190*k),strong:.25+.75*k,weak:.2+.4*k}
}
type Phone={vibrate?:(pattern:number)=>boolean;userActivation?:{hasBeenActive:boolean}}
export function crashHaptics(strength:number,pad:PadState|undefined,phone:Phone|undefined){
  const pulse=crashPulse(strength)
  rumble(pad,pulse)
  // Chrome logs an error for a call before the first tap.
  if(phone?.userActivation?.hasBeenActive===false)return
  try{phone?.vibrate?.(Math.round(pulse.duration*.45))}catch{/* Blocked by the embedding page. */}
}

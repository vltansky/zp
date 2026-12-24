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
// A shaking bridge deck, as short pulses while it lasts. A pad fades with the
// deck; a phone motor has one strength, so it only ticks for heavy vehicles.
export function deckHaptics(){
  let wait=0
  return (tremor:{level:number;slow:boolean},dt:number,pad:PadState|undefined,phone:Phone|undefined)=>{
    wait-=dt
    if(wait>0||tremor.level<.12)return
    wait=.25
    const k=clamp(tremor.level,0,1)
    rumble(pad,{duration:280,strong:tremor.slow?.22*k:0,weak:tremor.slow?.06*k:.3*k})
    if(k<.4||phone?.userActivation?.hasBeenActive===false)return
    wait=.4
    try{phone?.vibrate?.(Math.round(8+14*k))}catch{/* Blocked by the embedding page. */}
  }
}

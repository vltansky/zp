import {pedalLayout} from './controlIcons.ts'
import type {Thumb} from './joystick.ts'
import {savedSplitPedals} from './steeringSensitivity.ts'
import {telemetry} from './telemetry.ts'

// How the phone is held decides what the thumbs can reach. Upright, one thumb on the
// joystick does everything. Sideways, two thumbs can share the work: arrows on the left
// and pedals on the right. Half of the new players who hold the phone sideways may get
// the arrows, once the statistics show that there are enough of them.
// `share` is the part of them that does. 0 is no test, ?steer=arrows shows the layout.
export const share:number=0
export type Arm='arrows'|'stick'
const key='zp-steer-test'

/** The layout of this player. It is drawn once, for somebody new, and then stays. */
export function armOf(search:string,fresh:boolean,store:Pick<Storage,'getItem'|'setItem'>,part=share,dice=Math.random):Arm{
  const asked=new URLSearchParams(search).get('steer')
  if(asked==='arrows'||asked==='stick')return asked
  if(!part)return 'stick'
  try{
    const kept=store.getItem(key)
    if(kept==='arrows'||kept==='stick')return kept
    if(!fresh)return 'stick'
    const arm:Arm=dice()<part?'arrows':'stick'
    store.setItem(key,arm)
    return arm
  }catch{return 'stick'}
}

const wide=()=>matchMedia('(orientation:landscape)')
function mine():Arm{
  // Somebody who chose separate pedals has made up their mind.
  if(savedSplitPedals()&&!/[?&]steer=/.test(location.search))return 'stick'
  try{return armOf(location.search,!localStorage.getItem('zp-played'),localStorage)}catch{return 'stick'}
}

/** Lays out the pad for this player and again whenever the phone is turned. */
export function touchLayout(pad:HTMLElement,thumb:Thumb,release:()=>void=()=>{},signal?:AbortSignal){
  const turned=wide()
  let arm:Arm|undefined
  const lay=()=>{
    const arrows=thumb.arrows=turned.matches&&(arm??=mine())==='arrows'
    thumb.splitPedals=arrows||savedSplitPedals()
    pad.classList.toggle('arrows',arrows)
    pedalLayout(pad,thumb.splitPedals)
  }
  turned.addEventListener('change',()=>{release();lay()},{signal})
  lay()
  return lay
}

/** Notes once per visit how the phone is held: at first, after three minutes, and whether it was turned. */
export function watchHold(driving:()=>boolean,thumb:Thumb){
  const turned=wide(),used=(what:string)=>telemetry?.used('hold',what)
  let seconds=0,sideways=0,turns=false
  turned.addEventListener('change',()=>{turns=true})
  const timer=setInterval(()=>{
    if(document.hidden||!driving())return
    seconds++
    if(turned.matches)sideways++
    if(turns){turns=false;used(turned.matches?'to-sideways':'to-upright')}
    const way=sideways*2>seconds?'sideways':'upright'
    // At the wheel for twenty seconds: this is how the player settled.
    if(seconds===20){
      used(way)
      used(way+'-'+(thumb.arrows?'arrows':thumb.splitPedals?'pedals':'stick'))
    }
    if(seconds===180){used(way+'-3min');clearInterval(timer)}
  },1000)
}

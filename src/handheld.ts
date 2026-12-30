import {figure} from './figure.ts'
import {rainfall} from './wetness.ts'

// What people on the street hold. `doing` is what they want to do, `raise` how
// far the hands have come up for it, `cover` how far their umbrella is up.
export type Doing='phone'|'photo'
export interface Holding{doing?:Doing;raise?:number;cover?:number
  // What the hands still come down from.
  did?:Doing
  // Seconds left of sitting down.
  settling?:number}

// A bag stays in its hand, so its owner takes no pictures and gets wet.
export const handsFree=(seed:number)=>!figure(seed).bag
export const hasUmbrella=(seed:number)=>(seed>>>10)%8<5&&handsFree(seed)
// Whoever comes into view in the rain already has the umbrella open.
export const gear=(seed:number):Holding=>rainfall.value>.5&&hasUmbrella(seed)?{cover:1}:{}

export function lift(w:Holding&{blend:number},dt:number){
  if(w.doing&&w.blend<=0){
    w.did=w.doing
    w.raise=Math.min(1,(w.raise??0)+dt*1.9)
  }else if(w.raise)w.raise=Math.max(0,w.raise-dt*2.2)
}

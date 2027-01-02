import {winter} from './season.ts'

// Who the player is on the street: one of the scanned people, and the colours of
// what they wear. Zero is the game's own choice, which goes by the guest name.
export type Person={body:number;top:number;legs:number;hat:number;hair:number}
export type Part='top'|'legs'|'hat'|'hair'
const personKey='zp-person'
export const bodies=9
/** How many of them are women. They stand first in both files, see data/scan_people.mjs. */
export const women=5

// The number of a person in this list stays the same in both seasons, their place
// in the season's file does not. Six of the nine keep their face in winter.
const winterPlace=[1,3,0,2,4,5,6,8,7]
/** Place in the kinds of realPeople.ts. */
export const kindOfBody=(body:number,cold=winter)=>cold?winterPlace[body-1]:body-1

// Others receive the place in these lists, so only append. personPanel.ts names them.
export const cloths:readonly number[]=[0x1b1c20,0x1d2b45,0x5c5f66,0xb8b2a4,0x9c8a70,0x4b3527,0x5a1f29,0x9a2a30,0xa9792a,0x2f5240,0x35697c,0x3d5590,0x54407a,0xb0687f]
export const hairs:readonly number[]=[0x1f1a18,0x3f2c22,0x57452f,0x80674a]
export const shades=(part:Part)=>part==='hair'?hairs:cloths
export const hexOf=(part:Part,n:number)=>shades(part)[n-1] as number|undefined

// Mixed radix with room to append: 9 bodies, 19 cloths, 9 hair colours.
const sizes={body:10,top:20,legs:20,hat:20,hair:10} as const
const fields=Object.keys(sizes) as (keyof Person)[]
const most:Person={body:bodies,top:cloths.length,legs:cloths.length,hat:cloths.length,hair:hairs.length}
export const anyone:Person={body:0,top:0,legs:0,hat:0,hair:0}
export const codeOfPerson=(p:Person)=>fields.reduce<number>((n,f)=>n*sizes[f]+p[f],0)
export const personCodes=Object.values(sizes).reduce<number>((a,b)=>a*b,1)
/** A colour added by a newer game reads as the game's own choice. */
export function personOf(code:number):Person{
  const p={...anyone}
  for(const f of [...fields].reverse()){
    const n=code%sizes[f]
    p[f]=n<=most[f]?n:0
    code=Math.floor(code/sizes[f])
  }
  return p
}

export function readPerson(text:string|null):Person{
  try{
    const saved:unknown=JSON.parse(text??'')
    if(saved&&typeof saved==='object')return Object.fromEntries(fields.map(f=>{
      const n=(saved as Record<string,unknown>)[f]
      return [f,Number.isInteger(n)&&(n as number)>0&&(n as number)<=most[f]?n:0]
    })) as Person
  }catch{/* Nothing saved, or edited by hand. */}
  return {...anyone}
}
let kept:Person|undefined
export function ownPerson():Person{
  if(kept)return kept
  try{kept=readPerson(localStorage.getItem(personKey))}catch{kept={...anyone}}// Blocked storage.
  return kept
}
export function savePerson(next:Person){
  kept={...next}
  try{localStorage.setItem(personKey,JSON.stringify(kept))}catch{/* Lives until the page closes. */}
}

// The choice travels inside the pose, so the relay needs no update. Height and
// heading are cut to a whole millimetre and a ten-thousandth of a radian, and the
// same code stands behind both, far below anything that can be seen. An older
// game draws the person of the guest name there. The relay refuses a heading past
// half a turn, so the lowest one is cut upwards.
const sign=.37,high=1e-10,turn=1e-10
export function personFields(y:number,yaw:number,code:number){
  return code?{y:Math.floor(y*1e3)/1e3+(code+sign)*high,yaw:Math.max(-31415,Math.floor(yaw*1e4))/1e4+(code+sign)*turn}:{y,yaw}
}
const behind=(v:number,step:number,unit:number)=>(v-Math.floor(v/step+1e-7)*step)/unit-sign
export function personAt(y:number,yaw:number){
  const a=behind(y,1e-3,high),b=behind(yaw,1e-4,turn),code=Math.round(a)
  return code>0&&code<personCodes&&Math.abs(a-code)<.1&&Math.abs(b-code)<.1?code:undefined
}

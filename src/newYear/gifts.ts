import {festivalTree} from './showPlan.ts'

export const photoYaw=Math.atan2(.6,-.8)
export function atSleigh(u:number,v:number){
  return [festivalTree.at[0]+16-.8*u+.6*v,festivalTree.at[1]-12-.6*u-.8*v] as const
}
export const hostX=-3.6,hostZ=.88
export const mykolaiAt=atSleigh(hostX,hostZ),sleigh=atSleigh(2.7,.65)
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'})
export const giftDay=(now:number)=>calendar.format(now)

// A sealed parcel survives a reload. Once opened its colour is available
// at the sleigh for the rest of the visit and on subsequent days.
export type Gift={day:string;sealed:boolean;prize:number;collection:number}
export function readGift(raw:string|null):Gift{
  try{
    const g=JSON.parse(raw??'null')
    if(g&&typeof g.day==='string'&&typeof g.sealed==='boolean'&&Number.isInteger(g.prize)&&g.prize>=0&&g.prize<4&&
      Number.isInteger(g.collection)&&g.collection>=0&&g.collection<16)return g
  }catch{/* Ignore an interrupted save. */}
  return {day:'',sealed:false,prize:0,collection:0}
}
export function claimGift(g:Gift,now:number,roll:number):Gift{
  const day=giftDay(now)
  if(g.sealed||g.day>=day)return g
  const pool=[0,1,2,3].filter(i=>!(g.collection&(1<<i)))
  const prize=pool.length?pool[Math.floor(roll*pool.length)]:Math.floor(roll*4)
  return {...g,prize,day,sealed:true}
}
export const openGift=(g:Gift):Gift=>g.sealed?{...g,sealed:false,collection:g.collection|(1<<g.prize)}:g

// Use a free index between carousel seats and push messages. The effect
// travels through the existing relay and tab pose channels.
export const festSeat=2299
export const partyFields=(spark:number,hat:boolean)=>spark||hat?{seat:festSeat,sip:spark,cheer:Number(hat)}:undefined

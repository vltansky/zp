import {pendingKeys,playerStore,readSave,saveScope,writeSave} from './playerSave.ts'
import type {Ride} from './rides.ts'
import type {Season} from './season.ts'
import type {Point} from './types.ts'

// Where the player left off: the start screen offers to go on from here. It
// stays on the device and, for a signed-in player, in the account.
export type Visit={
  p:Point
  yaw:number
  foot:boolean
  season:Season
  weather:string
  hour:number
  /** The name kept in the transport menu, and the id of a chosen colour. */
  car:string
  colour?:string
  ride?:Ride
  /** The street, for the button. */
  street?:string
  /** Cars by name and other transport by id, the last one first. */
  recent:string[]
}
export const visitKey='zp-last-visit'
const weathers=['Clear','Overcast','Rain','Storm','Mist']
const vehicles:readonly Ride[]=['stork','heli','boat','tram','trolley','bus','van']
export const recentLimit=6

const text=(value:unknown,limit:number)=>typeof value==='string'&&value.length>0&&value.length<=limit?value:undefined

/** Takes only known fields. The account server uses it too. */
export function visitOf(value:unknown):Visit|undefined{
  if(!value||typeof value!=='object')return
  const v=value as Partial<Record<keyof Visit,unknown>>
  const {p,yaw,hour,weather,season}=v,car=text(v.car,40)
  if(!Array.isArray(p)||p.length!==2||!p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6))return
  if(typeof yaw!=='number'||!Number.isFinite(yaw)||typeof hour!=='number'||!(hour>=0&&hour<24))return
  if(season!=='summer'&&season!=='winter'||typeof weather!=='string'||!weathers.includes(weather)||!car)return
  const ride=vehicles.find(r=>r===v.ride),colour=text(v.colour,20),street=text(v.street,80)
  const recent=Array.isArray(v.recent)?v.recent.filter((r):r is string=>!!text(r,40)).slice(0,recentLimit):[]
  return {p:[p[0],p[1]],yaw,foot:v.foot===true,season,weather,hour,car,recent,
    ...(colour&&{colour}),...(ride&&{ride}),...(street&&{street})}
}

const read=(member:string|null)=>{
  try{return visitOf(JSON.parse(readSave(visitKey,member)??'null'))}catch{return}
}
/** A member who has not played here yet goes on from the guest's place on this device. */
export const savedVisit=()=>read(saveScope)??(saveScope?read(null):undefined)

/** `share` also sends it to the account. */
export function saveVisit(visit:Omit<Visit,'recent'>,share:boolean){
  const now=visit.ride??visit.car
  const recent=[now,...(read(saveScope)?.recent??[]).filter(r=>r!==now)].slice(0,recentLimit)
  const round=(n:number)=>Math.round(n*100)/100
  const value=JSON.stringify({...visit,p:visit.p.map(round),yaw:round(visit.yaw),hour:round(visit.hour)%24,recent})
  try{
    if(share)playerStore.setItem(visitKey,value)
    else writeSave(visitKey,value)
  }catch{/* Without storage the next visit starts anew. */}
}

/** The account helps only a device that has nothing of its own. */
export function restoreVisit(member:string,value:unknown){
  const visit=visitOf(value)
  if(visit&&!pendingKeys(member).has(visitKey)&&!read(member))writeSave(visitKey,JSON.stringify(visit),member)
}

/** Keeps the visit while the player is in the city. `now` is empty when there is nothing worth keeping. */
export function keepVisit(now:()=>Omit<Visit,'recent'>|undefined){
  const keep=(share:boolean)=>{
    const visit=now()
    if(visit)saveVisit(visit,share)
  }
  // Before the account sync listener sends its last request, like playerStats.ts.
  window.addEventListener('pagehide',()=>keep(true),true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)keep(true)},true)
  let ticks=0
  setInterval(()=>{if(!document.hidden)keep(++ticks%30===0)},10000)
}

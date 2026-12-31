import {cities,citiesPath} from './cityWire.ts'

// How many play on each server. The start lobby asks before the city loads, so nothing heavy here.
export type Cities={seats:number;online:number[]}
const patience=4000
// The last server is where idle players wait. New players reach it only when all others are full.
export const idleCity=cities

export async function askCities(address:string,ask:typeof fetch=fetch):Promise<Cities|undefined>{
  try{
    const reply=await ask(new URL(citiesPath,address.replace(/^ws/,'http')),{signal:AbortSignal.timeout(patience)})
    if(!reply.ok)return
    const {seats,online}=await reply.json() as Partial<Cities>
    if(Number.isInteger(seats)&&seats!>0&&Array.isArray(online)&&online.every(n=>Number.isInteger(n)&&n>=0))return {seats:seats!,online}
  }catch{/* The caller shows that the list is unavailable. */}
}
// Cities with people. The player's own stays even when the shared count is a few seconds old.
// Nobody plays on the waiting server, so it is not offered.
export function shownCities(online:readonly number[],own?:number){
  return online.map((_,i)=>i+1).filter(n=>n===own||online[n-1]&&n!==idleCity)
}
// Where a player starts: the wanted server while it has room, or the first one with people and room.
export function startCity({seats,online}:Cities,wanted?:number){
  const open=shownCities(online,wanted).filter(n=>online[n-1]<seats)
  return wanted&&open.includes(wanted)?wanted:open[0]
}

import type {Point} from './types.ts'
import {cityNumber,configuredCity,endpoint} from './cityWire.ts'

export type SpawnStreet={id:string;x:number;z:number;yaw:number}
// Where a newcomer may start when many arrive at once, all on Соборний проспект.
// Each has twelve free bays (qa/multiplayer.spec.ts). The relay picks by id and
// the game reads the pose, so an id must keep its meaning between releases.
// Глінка is the concert hall, the rest are the squares and crossings nearby.
export const spawnStreets:readonly SpawnStreet[]=[
  {id:'april',x:69,z:-478,yaw:2.26},
  {id:'festival',x:2241,z:1270.8,yaw:-.9},
  {id:'ukraina',x:1591.7,z:757.7,yaw:2.27},
  {id:'metalurhiv',x:-352,z:-839.6,yaw:-.89},
  {id:'hlinka',x:-771.2,z:-1153.1,yaw:2.26},
  {id:'stalevariv',x:1232.7,z:447.4,yaw:-.9}
]
export const spawnPath='spawn'
// A slow or older relay must not hold up the start of the game.
const patience=2000

// The usual spawn keeps its surveyed pose, so it is reported as no assignment.
export async function askSpawn(url:URL,host:string,ask:typeof fetch=fetch):Promise<SpawnStreet|undefined>{
  const address=endpoint(url,configuredCity(url,host))
  if(!address)return
  const spawn=new URL(spawnPath,address.replace(/^ws/,'http')),city=cityNumber(url.searchParams)
  if(city)spawn.searchParams.set('city',String(city))
  try{
    const reply=await ask(spawn,{signal:AbortSignal.timeout(patience)})
    if(!reply.ok)return
    const {spot}:{spot?:unknown}=await reply.json()
    return spawnStreets.slice(1).find(s=>s.id===spot)
  }catch{/* The usual spawn needs no relay. */}
}
// Solo lasts for this tab's visit, reloads included. Kept in localStorage, one
// accidental press used to leave the player alone on every later visit.
export function playsSolo(){
  try{return sessionStorage.getItem('zp-solo')==='1'}catch{return false/* Storage may be unavailable. */}
}
export const facing=(s:Omit<SpawnStreet,'id'>):{p:Point;target:Point}=>
  ({p:[s.x,s.z],target:[s.x+Math.sin(s.yaw),s.z-Math.cos(s.yaw)]})

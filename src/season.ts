// The city has two seasons: the summer it was measured in and a snowy New Year.
// The season is fixed when the page loads. Winter swaps shaders, crowns and
// lights, so summer keeps its own programs and pays nothing for the snow. The
// menu switches by opening the same spot again.
import {asked as cityDayAsked,cityDay} from './cityDay/mode.ts'
import {length as fairLength,spot as fairSpot} from './cityDay/plan.ts'
import {telemetry} from './telemetry.ts'

export type Season='summer'|'winter'
/** What a player sees who has never chosen. The one line to flip for a holiday. */
export const defaultSeason:Season='winter'

const key='zp-season',spotKey='zp-season-spot'
const known=(value:unknown):value is Season=>value==='summer'||value==='winter'
export function pickSeason(search:string,saved:string|null|undefined,first=defaultSeason,fair=cityDayAsked(search)):Season{
  const params=new URLSearchParams(search),asked=params.get('season')
  if(known(asked))return asked
  // The fair is held in October, before any snow.
  if(fair)return 'summer'
  // Checks and captures depend neither on an earlier choice nor on the holiday.
  if(params.has('qa'))return 'summer'
  return known(saved)?saved:first
}
function read(){
  try{return globalThis.localStorage?.getItem(key)}catch{return undefined}
}
// Workers and tests have no page to dress. They stay with the measured summer.
export const season=pickSeason(globalThis.location?.search??'',read(),globalThis.document?defaultSeason:'summer',cityDay)
export const winter=season==='winter'

export type Spot={x:number;z:number;yaw:number;foot?:boolean;car?:number;coat?:number;craft?:'boat'|'heli'|'stork';goal?:[number,number]}
/** The next page opens here. */
export function keepSpot(spot:Spot){
  try{sessionStorage.setItem(spotKey,JSON.stringify(spot))}catch{/* Private mode: the page opens at the start. */}
}
/** Open the other season on the same spot. */
export function switchSeason(next:Season,spot?:Spot){
  if(next===season)return
  try{
    localStorage.setItem(key,next)
  }catch{/* Private mode: the address below still carries the choice. */}
  if(spot)keepSpot(spot)
  telemetry?.navigating()
  const url=new URL(location.href)
  url.searchParams.delete('fair')
  url.searchParams.set('season',next)
  url.hash=''
  location.replace(url)
}
/** Open the City Day fair, on foot, just inside its barriers. The season chosen before
 * stays saved for the ordinary city. */
export function openFair(from?:Spot){
  if(cityDay)return
  // Whoever is at the embankment already stays near that spot.
  let s=27
  if(from)for(let k=27,best=90;k<fairLength.park-30;k+=4){
    const p=fairSpot('park',k,-1),d=Math.hypot(p.x-from.x,p.z-from.z)
    if(d<best){best=d;s=k}
  }
  const {x,z,u,v}=fairSpot('park',s,-1)
  keepSpot({x,z,yaw:Math.atan2(u,-v),foot:true})
  telemetry?.navigating()
  const url=new URL(location.href)
  url.searchParams.delete('season')
  url.searchParams.set('fair','1')
  url.hash=''
  location.replace(url)
}
/** Back to the ordinary city in the season chosen before. */
export function leaveFair(spot:Spot){
  keepSpot(spot)
  telemetry?.navigating()
  const url=new URL(location.href),saved=read()
  url.searchParams.delete('fair')
  // A named season also keeps the October fair from opening again at once.
  url.searchParams.set('season',known(saved)?saved:defaultSeason)
  url.hash=''
  location.replace(url)
}
/** Where the player stood when the season or the release changed, once. */
export const seasonSpot=(():Spot|undefined=>{
  try{
    const text=globalThis.sessionStorage?.getItem(spotKey)
    if(!text)return
    sessionStorage.removeItem(spotKey)
    const raw=JSON.parse(text)
    const {x,z,yaw,foot,car,coat,craft,goal}=raw
    if(![x,z,yaw].every(Number.isFinite))return
    const out:Spot={x,z,yaw,foot:foot===true}
    if(Number.isInteger(car)&&car>=0)out.car=car
    if(Number.isInteger(coat)&&coat>=0)out.coat=coat
    if(craft==='boat'||craft==='heli'||craft==='stork')out.craft=craft
    if(Array.isArray(goal)&&goal.length===2&&goal.every(Number.isFinite))out.goal=[goal[0],goal[1]]
    return out
  }catch{/* No storage, no spot. */}
})()

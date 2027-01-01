// The city has two seasons: the summer it was measured in and a snowy New Year.
// The season is fixed when the page loads. Winter swaps shaders, crowns and
// lights, so summer keeps its own programs and pays nothing for the snow. The
// menu switches by opening the same spot again.
import {asked as cityDayAsked,cityDay} from './cityDay/mode.ts'
import {spot as fairSpot} from './cityDay/plan.ts'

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

export type Spot={x:number;z:number;yaw:number;foot?:boolean}
/** The next page opens here. */
export function keepSpot(spot:Spot){
  try{sessionStorage.setItem(spotKey,JSON.stringify(spot))}catch{/* Private mode: the page opens at the start. */}
}
/** Open the other season on the same spot. */
export function switchSeason(next:Season,spot?:Spot){
  if(next===season&&!cityDay)return
  try{
    localStorage.setItem(key,next)
  }catch{/* Private mode: the address below still carries the choice. */}
  if(spot)keepSpot(spot)
  const url=new URL(location.href)
  url.searchParams.delete('fair')
  url.searchParams.set('season',next)
  url.hash=''
  location.replace(url)
}
/** Open the City Day fair, on foot just inside its barriers. The season chosen before
 * stays saved for the ordinary city. */
export function openFair(){
  if(cityDay)return
  const {x,z,u,v}=fairSpot('park',27,-1)
  keepSpot({x,z,yaw:Math.atan2(u,-v),foot:true})
  const url=new URL(location.href)
  url.searchParams.delete('season')
  url.searchParams.set('fair','1')
  url.hash=''
  location.replace(url)
}
/** Where the player stood when the season or the release changed, once. */
export const seasonSpot=(():Spot|undefined=>{
  try{
    const text=globalThis.sessionStorage?.getItem(spotKey)
    if(!text)return
    sessionStorage.removeItem(spotKey)
    const {x,z,yaw,foot}=JSON.parse(text)
    if([x,z,yaw].every(Number.isFinite))return {x,z,yaw,foot:foot===true}
  }catch{/* No storage, no spot. */}
})()

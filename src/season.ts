import {privateArrival} from './homePrivacy.ts'
// The city has two seasons: the summer it was measured in and a snowy New Year.
// The season is fixed when the page loads. Winter swaps shaders, crowns and
// lights, so summer keeps its own programs and pays nothing for the snow. The
// menu switches by opening the same spot again.
export type Season='summer'|'winter'
/** What a player sees who has never chosen. The one line to flip for a holiday. */
export const defaultSeason:Season='winter'

const key='zp-season',spotKey='zp-season-spot'
const known=(value:unknown):value is Season=>value==='summer'||value==='winter'
export function pickSeason(search:string,saved:string|null|undefined,first=defaultSeason):Season{
  const params=new URLSearchParams(search),asked=params.get('season')
  if(known(asked))return asked
  // Checks and captures depend neither on an earlier choice nor on the holiday.
  if(params.has('qa'))return 'summer'
  return known(saved)?saved:first
}
function read(){
  try{return globalThis.localStorage?.getItem(key)}catch{return undefined}
}
// Workers and tests have no page to dress. They stay with the measured summer.
export const season=pickSeason(globalThis.location?.search??'',read(),globalThis.document?defaultSeason:'summer')
export const winter=season==='winter'

export type Spot={x:number;z:number;yaw:number}
/** The next page opens here. */
export function keepSpot(spot:Spot){
  try{sessionStorage.setItem(spotKey,JSON.stringify(privateArrival?{...spot,soloArrival:true}:spot))}catch{/* Private mode: the page opens at the start. */}
}
/** Open the other season on the same spot. */
export function switchSeason(next:Season,spot?:Spot){
  if(next===season)return
  try{
    localStorage.setItem(key,next)
  }catch{/* Private mode: the address below still carries the choice. */}
  if(spot)keepSpot(spot)
  const url=new URL(location.href)
  url.searchParams.set('season',next)
  url.hash=''
  location.replace(url)
}
/** Where the player stood when the season or the release changed, once. */
// Changing season or reloading for an update must not publish a private arrival.
export const seasonSpot=(():(Spot&{soloArrival?:boolean})|undefined=>{
  try{
    const text=globalThis.sessionStorage?.getItem(spotKey)
    if(!text)return
    sessionStorage.removeItem(spotKey)
    const {x,z,yaw,soloArrival}=JSON.parse(text)
    if([x,z,yaw].every(Number.isFinite))return soloArrival===true?{x,z,yaw,soloArrival}:{x,z,yaw}
  }catch{/* No storage, no spot. */}
})()

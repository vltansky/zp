// The city has two seasons: the summer it was measured in and a snowy New Year.
// The season is fixed when the page loads. Winter swaps shaders, crowns and
// lights, so summer keeps its own programs and pays nothing for the snow. The
// menu switches by opening the same spot again.
export type Season='summer'|'winter'
/** What a player sees who has never chosen. The one line to flip for a holiday. */
export const defaultSeason:Season='summer'

const key='zp-season',spotKey='zp-season-spot'
const known=(value:unknown):value is Season=>value==='summer'||value==='winter'
export function pickSeason(search:string,saved:string|null|undefined):Season{
  const params=new URLSearchParams(search),asked=params.get('season')
  if(known(asked))return asked
  // Checks and captures must not depend on what somebody chose earlier.
  return !params.has('qa')&&known(saved)?saved:defaultSeason
}
function read(){
  try{return globalThis.localStorage?.getItem(key)}catch{return undefined}
}
export const season=pickSeason(globalThis.location?.search??'',read())
export const winter=season==='winter'

export type Spot={x:number;z:number;yaw:number}
/** Open the other season on the same spot. */
export function switchSeason(next:Season,spot?:Spot){
  if(next===season)return
  try{
    localStorage.setItem(key,next)
    if(spot)sessionStorage.setItem(spotKey,JSON.stringify(spot))
  }catch{/* Private mode: the address below still carries the choice. */}
  const url=new URL(location.href)
  url.searchParams.set('season',next)
  url.hash=''
  location.replace(url)
}
/** Where the player stood when the season changed, once. */
export const seasonSpot=(():Spot|undefined=>{
  try{
    const text=globalThis.sessionStorage?.getItem(spotKey)
    if(!text)return
    sessionStorage.removeItem(spotKey)
    const {x,z,yaw}=JSON.parse(text)
    if([x,z,yaw].every(Number.isFinite))return {x,z,yaw}
  }catch{/* No storage, no spot. */}
})()

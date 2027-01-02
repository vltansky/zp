import table from '../data/towns/towns.json' with {type:'json'}
import {tr} from './i18n.ts'

/** The maps a train can reach. Запоріжжя is the home map and has no id. */
export type TownId=keyof typeof table
const page=globalThis.document?.getElementById?.('data')?.dataset?.towns
// The standalone file carries no other maps, so there every address opens Запоріжжя.
const maps:Partial<Record<string,string>>=page?JSON.parse(page):{}
const query=new URLSearchParams(typeof location==='undefined'?'':location.search)
const asked=query.get('town')??''

export const town:TownId|undefined=asked in table&&maps[asked]?asked as TownId:undefined
export const townMap=town&&maps[town]
/** Arrivals step out at the railway station, in any town. */
export const byTrain=query.has('train')
/** The page was opened for a station, so the private start at home does not apply. */
export const away=!!town||byTrain

export const reachable=()=>(Object.keys(table) as TownId[]).filter(id=>maps[id])
export const townName=(id?:TownId)=>id?tr(table[id].name):tr('Запоріжжя')

// Inverse of data/towns/extract.mjs.
export function geoIn(id:TownId,x:number,z:number){
  const {at,bbox:[south,west,north,east]}=table[id],lat=(south+north)/2
  return {lat:lat-(z-at[1])/111180,lng:(west+east)/2+(x-at[0])/(111320*Math.cos(lat*Math.PI/180))}
}
/** Map point of a [latitude, longitude] pair from towns.json. */
function townPoint(id:TownId,[lat,lng]:readonly number[]):[number,number]{
  const {at,bbox:[south,west,north,east]}=table[id],mid=(south+north)/2
  return [at[0]+(lng-(west+east)/2)*111320*Math.cos(mid*Math.PI/180),at[1]+(mid-lat)*111180]
}
export const townPlaces=(id:TownId)=>({centre:townPoint(id,table[id].centre),station:townPoint(id,table[id].station)})
export const townGeo=(x:number,z:number)=>town&&geoIn(town,x,z)

/** An address, a saved home or a link may point at a town this page does not hold. */
export const offMap=([x,z]:readonly number[],[left,top,right,bottom]:readonly number[])=>x<left||x>right||z<top||z>bottom

/** A journey is a page load: the next map starts with nothing left of this one. */
export function trainTo(id:TownId|undefined,from:string){
  const url=new URL(from),old=new URL(from).searchParams
  url.hash=''
  url.search=''
  if(id)url.searchParams.set('town',id)
  url.searchParams.set('train','1')
  // Friends ride together only if the server number survives the page load.
  for(const key of ['lang','city','qa']){
    const value=old.get(key)
    if(value!==null)url.searchParams.set(key,value)
  }
  return url.href
}

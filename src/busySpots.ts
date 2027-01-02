import {placeName,tr} from './i18n.ts'
import {cityDistrict} from './cityDistrict.ts'
import type {Atlas} from './map.ts'
import type {Point} from './types.ts'

type Person={x:number;z:number;drive:boolean;away?:boolean}
export interface BusySpot<T extends Person=Person>{x:number;z:number;who:T[];nearest:T}

// Metres around one player within which the others count as the same company,
// wide enough for a square or a parking lot, and how many make a company.
const reach=130,few=3

/** Where players are gathered now, the largest company first. Nobody is counted twice. */
export function busySpots<T extends Person>(people:readonly T[]):BusySpot<T>[]{
  const spots:BusySpot<T>[]=[]
  let left=people.filter(p=>!p.away)
  while(left.length>=few){
    let who:T[]=[]
    for(const a of left){
      const near=left.filter(b=>Math.hypot(a.x-b.x,a.z-b.z)<reach)
      if(near.length>who.length)who=near
    }
    if(who.length<few)break
    const x=who.reduce((s,p)=>s+p.x,0)/who.length,z=who.reduce((s,p)=>s+p.z,0)/who.length
    const far=(p:T)=>Math.hypot(p.x-x,p.z-z)
    spots.push({x,z,who,nearest:who.reduce((a,b)=>far(b)<far(a)?b:a)})
    left=left.filter(p=>!who.includes(p))
  }
  return spots
}

/** What people call this point: a known place close by, or else its street or district. */
export function spotName(atlas:Atlas,[x,z]:Point){
  let best:string|undefined,near=220
  for(const s of [...(atlas.sights?.()??[]),...atlas.city.places]){
    const d=Math.hypot(s.p[0]-x,s.p[1]-z)
    if(d<near){near=d;best=placeName(s.name)}
  }
  if(best)return best
  const road=atlas.player.world.street(x,z,true,true).edge?.r.name
  return road?placeName(road):cityDistrict(x,z)??tr('Точка на мапі')
}

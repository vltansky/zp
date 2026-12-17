import {studentHalls} from './entrances.ts'
import {profiles} from './profiles.ts'
import {steelId} from './courtyardArchPlan.ts'
import {brickFronts} from './porchPlan.ts'
import {precast} from './bond.ts'
import {estimatedFloors} from './residential.ts'
import {depots,massing,parapet} from './massing.ts'
import {gymnasiumId,levels as gymnasiumLevels,rise as gymnasiumRise,palette as gymnasiumPalette} from './gymnasiumPlan.ts'
import type {Building} from './types.ts'

export function hash(seed: number) {
  let k = Math.imul(seed ^ seed >>> 16, 0x7feb352d)
  k = Math.imul(k ^ k >>> 15, 0x846ca68b)
  return ((k ^ k >>> 16) >>> 0) / 4294967296
}

export function pick(colors:number[],seed:number){return colors[Math.floor(hash(seed)*colors.length)]}

const avenueTones=new Map([
  [113812710,0xddd1bc],[114520204,0xe0d4bc],[163553701,0xbc9b7f],
  [162775568,0xb39779],[162775557,0xb79372],[164165399,0xae9275],[60905833,0xbca186]
])
// Storeys, floor height and finish read from photographs. Unlike profiles
// these keep the generated doors and the residential window grid.
// 149, 151, 186-А: buff ceramic ashlar of the Vegman ensemble (2013–2015 photos).
// 24/41: four storeys with the tower.
const photographed=new Map<number,[number,number,number]>([
  [60908481,[5,3.55,0xd3b58a]],[60908477,[5,3.55,0xd3b58a]],[1383635459,[5,3.68,0xd3b58a]],
  [143977979,[4,3.35,0xe5d4ad]],
  // Gymnasium №50 (1936): three storeys over a raised ground floor, 2014 street photos.
  [gymnasiumId,[gymnasiumLevels,gymnasiumRise,gymnasiumPalette.wing]]
])
export const plaster=[0xe0c8a6,0xb7b8ad,0xeec9a5,0xd4cbb7,0xe7d7ba,0xccc2b4,0xe4d5b8,0xd9a78c,0xeddaae]
const masonry=[0xe8dfc5,0xc89475,0xe1e2da,0xe0c79f,0xe6d5be]

// Use the same surveyed overrides, fallbacks and colour seed at street
// level and across the river. A fallback floor count is never evidence.
export function buildingStyle(building:Building){
  const {id,type}=building
  const profile=profiles.get(id)
  const small=!profile&&depots.has(type)
  const survey=building.material?undefined:brickFronts.get(id)
  const academy=studentHalls.has(id)
  const brick=academy||!!survey||id===118587485||id===118587612||id===118587605||id===47497166||!profile&&(building.material==='brick'||!building.material&&hash(id+56)>.77)
  const estimated=profile?undefined:estimatedFloors(building)
  const seen=photographed.get(id)
  // Large non-residential footprints take storeys and ceiling height from
  // use and plan depth; see massing.ts. Measured values still come first.
  const mass=profile||seen?undefined:massing(building)
  const levels=profile?.[0]??seen?.[0]??mass?.levels??building.levels??estimated??(building.height?Math.round(building.height/3.2):small?1:type==='apartments'?5:type==='school'?3:2)
  const steel=id===steelId
  const rise=steel?3.78:id===6368086?4.35:profile?.[1]??seen?.[1]??mass?.rise??(building.height?building.height/Math.max(1,levels):levels<4?3.44:3.05)
  const tiled=!profile&&precast(building)
  const tint=academy?0xd4bd94:steel?0xe4b387:profile?.[2]??seen?.[2]??survey?.[0]??(id===52500958?0xe0ceb1:avenueTones.get(id))??(building.colour&&/^#[0-9a-fA-F]{6}$/.test(building.colour)?parseInt(building.colour.slice(1),16):tiled?pick([0xdfded8,0xe0e1dd,0xdadbd7,0xd7dad5],id):pick(brick?masonry:plaster,id))
  // Parapets replace the hipped roof only where one could have been drawn.
  const flat=!profile&&!seen&&levels<5&&parapet(building)
  return {profile,small,survey,brick,estimated,levels,steel,rise,tiled,tint,mass,flat}
}

export function windowCount(type:string,levels:number,width:number){
  return Math.floor(width/(type==='school'?2.7:levels>5?3.17:3.44))
}

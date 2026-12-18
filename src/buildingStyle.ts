import {avenueHeritage} from './avenueHeritage.ts'
import {centres} from './centrePlan.ts'
import {districtPaint,renderZone} from './neighbourhood.ts'
import {studentHalls} from './entrances.ts'
import {schools} from './schoolSites.ts'
import {profiles} from './profiles.ts'
import {steelId} from './courtyardArchPlan.ts'
import {brickFronts} from './porchPlan.ts'
import {precast} from './bond.ts'
import {estimatedFloors} from './residential.ts'
import type {Building} from './types.ts'

export function hash(seed: number) {
  let k = Math.imul(seed ^ seed >>> 16, 0x7feb352d)
  k = Math.imul(k ^ k >>> 15, 0x846ca68b)
  return ((k ^ k >>> 16) >>> 0) / 4294967296
}

export function pick(colors:number[],seed:number){return colors[Math.floor(hash(seed)*colors.length)]}

const squareBlocks=new Set([60908477,60908481])
const avenueTones=new Map([
  [60908477,0xd8b48d],[60908481,0xd6b896],
  [113812710,0xddd1bc],[114520204,0xe0d4bc],[163553701,0xbc9b7f],
  [162775568,0xb39779],[162775557,0xb79372],[164165399,0xae9275],[60905833,0xbca186]
])
export const plaster=[0xe0c8a6,0xb7b8ad,0xeec9a5,0xd4cbb7,0xe7d7ba,0xccc2b4,0xe4d5b8,0xd9a78c,0xeddaae]
const masonry=[0xe8dfc5,0xc89475,0xe1e2da,0xe0c79f,0xe6d5be]
const publicUses=new Set(['hospital','school','university','college','kindergarten','public','civic',
  'church','temple','synagogue','kingdom_hall','cinema','office','train_station','market','retail','commercial'])
const depots = new Set(['garage','garages','shed','industrial','warehouse','hut','roof','kiosk'])

// 435 of the 439 local house/detached footprints up to 150 m² with
// recorded height or storey data are single storey. This is a fallback
// for numbered homes only, never a survey or an apartment classification.
function compactDwelling(b:Building){
  if((b.type!=='house'&&b.type!=='detached')||!b.number||b.name||b.shop||b.roof||
    b.height!=null||b.levels!=null||b.p.length<3||b.p.length>9)return false
  let twice=0
  for(const [i,[x,z]] of b.p.entries()){
    const [a,c]=b.p[(i+1)%b.p.length]
    twice+=x*c-z*a
  }
  return Math.abs(twice)<=300
}

// Use the same surveyed overrides, fallbacks and colour seed at street
// level and across the river. A fallback floor count is never evidence.
export function buildingStyle(building:Building){
  const {id}=building
  // Resolve the use before residential inference. The skyline and the
  // walkable model must agree even when OSM has only building=yes.
  const type=schools.has(id)?'school':building.type
  const profile=profiles.get(id)
  // Manual silhouettes own their whole mesh. For street elevations retain
  // the normal shop, passage and entrance paths, including the distant mesh.
  const heritage=profile?undefined:avenueHeritage.get(id)
  const small=!profile&&depots.has(type)
  const survey=building.material?undefined:brickFronts.get(id)
  const academy=studentHalls.has(id)
  const brick=heritage&&!building.material?heritage[4]==='brick':id===164367202||id===164367169||id===164367174||academy||!!survey||id===118587485||id===118587612||id===118587605||id===47497166||!profile&&(building.material==='brick'||!building.material&&hash(id+56)>.77)
  // A shop node in a residential block cannot change its host's roofline.
  const market=!profile&&building.shop==='supermarket'&&(type==='yes'||type==='retail')&&
    (building.levels??1)===1&&!building.height
  const estimated=profile||market||heritage||type==='school'?undefined:estimatedFloors(building)
  // Quarter 8 has three residential rows above the commercial ground floor.
  // Only correct the old three-row tag, so future surveys still take priority.
  const mappedRows=(id===430218954||id===163557387)&&building.levels===3?undefined:building.levels
  // Side wings lack levels in this extract. A future measured height wins.
  const wing=building.height?undefined:id===1328912591?4:id===430218952?3:undefined
  const compact=!profile&&!market&&!heritage&&!survey&&type===building.type&&compactDwelling(building)
  const levels=profile?.[0]??mappedRows??heritage?.[1]??wing??(market?1:estimated)??(building.height?Math.round(building.height/3.2):small?1:type==='apartments'?5:type==='school'?3:compact?1:2)
  const steel=id===steelId
  const centre=centres.get(id)
  const rise=centre&&!building.height?(centre[2]-.66)/levels:market?(id===300802201?5.03:4.47):steel?3.78:squareBlocks.has(id)?3.68:id===6368086?4.35:profile?.[1]??(building.height?building.height/Math.max(1,levels):heritage?.[2]??(levels<4?3.44:3.05))
  const tiled=!profile&&!heritage&&precast(building)
  const zone=!brick&&!profile&&!tiled&&renderZone(building)
  const tint=academy?0xd4bd94:steel?0xe4b387:profile?.[2]??survey?.[0]??(id===52500958?0xe0ceb1:avenueTones.get(id))??(building.colour&&/^#[0-9a-fA-F]{6}$/.test(building.colour)?parseInt(building.colour.slice(1),16):heritage?.[3]??(tiled?pick([0xdfded8,0xe0e1dd,0xdadbd7,0xd7dad5],id):pick(brick?masonry:zone?districtPaint[zone]:plaster,id)))
  const publicHall=heritage?.[4]==='civic'||publicUses.has(type)||id===60905925||type==='yes'&&!!building.name&&
    /^(автовокзал|автостанція|річковий вокзал|музей|театр|кінотеатр|палац|бібліотека)(?: |$)/iu.test(building.name)
  return {type,heritage,publicHall,market,profile,small,compact,survey,brick,estimated,levels,steel,rise,tiled,tint}
}

export function windowCount(type:string,levels:number,width:number){
  return Math.floor(width/(type==='school'?2.7:levels>5?3.17:3.44))
}

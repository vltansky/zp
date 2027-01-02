// Houses of the pre-1917 centre of another town. The snapshot has no
// start_date there, so the class comes from storeys, plan, use and position.
import {footprint} from './massing.ts'
import {distance} from './planar.ts'
import {hash,pick} from './buildingStyle.ts'
import {streetSides} from './streetSides.ts'
import type {Building,City} from './types.ts'

/** Stored on the building so mesh, doors, skyline and the page worker agree. */
export interface OldTown {
  storeys:number
  rise:number
  colour:number
  form:'brick'|'stone'
  /** Edges of the clockwise ring that face a street. The rest are plain yard walls. */
  street:number[]
  /** Ground floor of a main street: display windows instead of rooms. */
  trade?:true
}
/** Reach from the mapped centre, and how far out a cottage still counts. */
const oldTownReach=1500
const cottageReach=950
const uses=new Set(['yes','apartments','residential','house','detached','commercial','retail','office','public','civic','hotel'])
const trading=new Set(['primary','secondary','tertiary','pedestrian'])
const stucco=[0xe2cb98,0xeadfc8,0xbcc6a8,0xd8b29a,0xb7c5cc,0xcfc4b0,0xe3d09a,0xc99a7c,0xe5dfd2,0xd6c0a0]
const brickwork=[0xb07a5f,0xa8735a,0xb5835f,0xab7c68]

/** Storeys and plan of a town house of that time, or undefined. Exported for the spec. */
export function oldTownLevels(b:Building,fromCentre:number):number|undefined{
  if(!uses.has(b.type)||b.height||b.party||b.abandoned||b.material&&b.material!=='brick'||b.roof==='flat')return
  const built=Number(b.startDate?.match(/1[6-9]\d\d/)?.[0])
  if(built>1917)return
  const {area,depth}=footprint(b)
  if(area<95||area>1500||depth>24)return
  const mapped=b.levels??b.guess
  // Private cottages keep their own generator.
  if((b.type==='house'||b.type==='detached')&&area<240&&(mapped??1)<2||area<135&&(mapped??1)<2)return
  // Four mapped storeys of flats are a post-war block far more often.
  if(mapped!==undefined)return mapped<=3||mapped===4&&built<=1917?mapped:undefined
  if(fromCentre>cottageReach&&area<180)return
  return area<210?1:area>650&&fromCentre<700&&hash(b.id+17)>.45?3:2
}

/** Mark the houses in place. Only towns call this; `exempt` keeps landmarks out. */
export function markOldTown(city:City,buildings:Building[],exempt:(id:number)=>boolean){
  const centre=city.places.find(p=>p.id==='centre')?.p
  if(!centre)return
  const near=buildings.filter(b=>distance(b.p[0],centre)<oldTownReach+80),sides=streetSides(city,near,16)
  for(const b of near){
    if(exempt(b.id)||b.p.length<4)continue
    const away=distance(b.p[0],centre),levels=oldTownLevels(b,away)
    if(!levels)continue
    const faced=sides(b),street=faced.map(s=>s.edge),trade=faced.some(s=>s.roads.some(r=>trading.has(r.type)))
    if(!street.length)continue
    const brick=b.material==='brick'||hash(b.id+91)>.74
    b.oldTown={storeys:levels,rise:levels===1?4.5:levels===2?4.25:4.05,colour:pick(brick?brickwork:stucco,b.id+5),form:brick?'brick':'stone',street,
      ...trade&&(levels>1||b.shop)?{trade:true as const}:{}}
  }
}

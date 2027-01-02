// Houses of the pre-1917 centre of another town. The snapshot has no
// start_date there, so the class comes from storeys, plan, use and position.
import {footprint} from './massing.ts'
import {distance,inside,nearest} from './planar.ts'
import {hash,pick} from './buildingStyle.ts'
import {clockwise} from './storefronts.ts'
import type {Building,City,Point,Road} from './types.ts'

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
export const oldTownReach=1500
const cottageReach=950
const uses=new Set(['yes','apartments','residential','house','detached','commercial','retail','office','public','civic','hotel'])
const streets=new Set(['primary','secondary','tertiary','residential','unclassified','living_street','pedestrian','trunk'])
const trading=new Set(['primary','secondary','tertiary','pedestrian'])
const stucco=[0xe2cb98,0xeadfc8,0xbcc6a8,0xd8b29a,0xb7c5cc,0xcfc4b0,0xe3d09a,0xc99a7c,0xe5dfd2,0xd6c0a0]
const brickwork=[0xb07a5f,0xa8735a,0xb5835f,0xab7c68]
const cell=64

type Street={a:Point;b:Point;road:Road}
const key=(x:number,z:number)=>Math.floor(x/cell)*65536+Math.floor(z/cell)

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

function grid<T>(){
  const cells=new Map<number,T[]>()
  return {
    add(l:number,t:number,r:number,b:number,value:T){
      for(let i=Math.floor(l/cell);i<=Math.floor(r/cell);i++)for(let j=Math.floor(t/cell);j<=Math.floor(b/cell);j++){
        const k=i*65536+j,list=cells.get(k)
        if(list)list.push(value)
        else cells.set(k,[value])
      }
    },
    at:(x:number,z:number)=>cells.get(key(x,z))??[],
  }
}

/** Mark the houses in place. Only towns call this; `exempt` keeps landmarks out. */
export function markOldTown(city:City,buildings:Building[],exempt:(id:number)=>boolean){
  const centre=city.places.find(p=>p.id==='centre')?.p
  if(!centre)return
  const reach=26,roads=grid<Street>(),houses=grid<Building>()
  for(const road of city.roads){
    if(!streets.has(road.type)||road.bridge)continue
    for(let i=1;i<road.p.length;i++){
      const a=road.p[i-1],b=road.p[i]
      roads.add(Math.min(a[0],b[0])-reach,Math.min(a[1],b[1])-reach,Math.max(a[0],b[0])+reach,Math.max(a[1],b[1])+reach,{a,b,road})
    }
  }
  const near=buildings.filter(b=>distance(b.p[0],centre)<oldTownReach+80)
  for(const b of near){
    const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1])
    houses.add(Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs),b)
  }
  for(const b of near){
    if(exempt(b.id)||b.p.length<4)continue
    const away=distance(b.p[0],centre),levels=oldTownLevels(b,away)
    if(!levels)continue
    const ring=clockwise(b.p),street:number[]=[]
    let trade=false
    for(const [edge,a] of ring.entries()){
      const end=ring[(edge+1)%ring.length],length=distance(a,end)
      if(length<4)continue
      const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
      const mid:Point=[(a[0]+end[0])/2,(a[1]+end[1])/2],out:Point=[mid[0]-v,mid[1]+u]
      const facing=roads.at(...mid).filter(s=>{
        const q=nearest(...mid,s.a,s.b),d=distance(q,mid)
        // The wall looks at the carriageway, not along it or away from it.
        return d<s.road.w/2+16&&(q[0]-mid[0])*-v+(q[1]-mid[1])*u>.75*d
      })
      if(!facing.length||houses.at(...out).some(o=>o!==b&&inside(...out,o.p)))continue
      street.push(edge)
      trade||=facing.some(s=>trading.has(s.road.type))
    }
    if(!street.length)continue
    const brick=b.material==='brick'||hash(b.id+91)>.74
    b.oldTown={storeys:levels,rise:levels===1?4.5:levels===2?4.25:4.05,colour:pick(brick?brickwork:stucco,b.id+5),form:brick?'brick':'stone',street,
      ...trade&&(levels>1||b.shop)?{trade:true as const}:{}}
  }
}

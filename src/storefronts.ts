import type { Building, City, Item, Point } from './types.ts'
import {distance, inside, nearest} from './geography.ts'

export interface Frontage {center:number; width:number; name:string; source:Item|Building}
type FaceShops=Map<Point, Frontage[]>
export const shopfronts = new WeakMap<Building, FaceShops>()
const exempt=new Set([138150860,156580012,5674898,5674899,47497166,475839945,163559970,426011451])
const excludedUses = new Set(['school','university','college','temple','church','hospital','train_station','garage','garages','shed','hut','roof','kiosk'])

interface Candidate {building:Building; a:Point; length:number; offset:number; score:number; source:Building|Item;name:string}
function walls(b:Building){
  const p=b.p
  const winding=p.reduce((sum,[x,z],i)=>sum+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0)
  const ring=winding>0?p.slice().reverse():p
  return ring.map((a,i)=>{
    const end=ring[(i+1)%p.length]
    return {a,end,length:distance(a,end)}
  }).filter(w=>w.length>3.66)
}

function match(item:Item,nearby:Building[]){
  let best:Candidate|undefined
  for(const b of nearby){
    if(exempt.has(b.id)||excludedUses.has(b.type)||b.id>=426020119&&b.id<=426020139)continue
    const bound=inside(...item.p,b.p)?8.75:.45
    for(const {a,end,length} of walls(b)){
      const projection=nearest(...item.p,a,end)
      const d=distance(projection,item.p)
      if(d>bound)continue
      const offset=distance(projection,a)
      const score=d+Math.max(0,1.58-Math.min(offset,length-offset))
      if(best&&score>=best.score)continue
      best={building:b,a,length,offset,score,source:item,name:item.name!}
    }
  }
  return best
}

function bestWall(b:Building,roadDistance:(p:Point)=>number) {
  let best:Candidate|undefined
  for(const {a,end,length} of walls(b)){
    const center:Point=[(a[0]+end[0])/2,(a[1]+end[1])/2]
    const score=roadDistance(center)-.22*Math.min(length,25)
    if(!best||score<best.score)best={building:b,a,length,offset:length/2,score,source:b,name:b.name!}
  }
  return best
}

// Resolve once across tile boundaries. Prefer POIs on the actual wall, then interior points.
// Never repeat a building's own shop name around the block or infer a sign on an unrelated address.
export function indexShops(city:City,nearby:(p:Point)=>Building[],roadDistance:(p:Point)=>number) {
  const candidates:Candidate[]=[]
  for(const b of city.buildings)shopfronts.delete(b)
  const add=(c:Candidate)=>{
    const {building:b,a,length,offset,name,source}=c
    const fronts=shopfronts.get(b)??new Map<Point, Frontage[]>()
    const face=fronts.get(a)??[]
    if([...fronts.values()].some(list=>list.some(f=>f.name===name)))return
    const width=Math.min(length-.47,Math.max(3.3,Math.min(name.length*.39+1.12,6.95)))
    const center=Math.max(width/2+.19,Math.min(length-width/2-.19,offset))
    if(face.some(f=>Math.abs(f.center-center)<(f.width+width)/2+.18))return
    face.push({center,width,name,source})
    fronts.set(a,face)
    shopfronts.set(b,fronts)
  }
  for(const item of city.items){
    if(item.type!=='shop'||!item.name)continue
    const found=match(item,nearby(item.p))
    if(found)candidates.push(found)
  }
  candidates.sort((a,b)=>a.score-b.score)
  candidates.forEach(add)
  for(const b of city.buildings){
    if(!b.shop||!b.name||exempt.has(b.id)||excludedUses.has(b.type))continue
    const found=bestWall(b,roadDistance)
    if(found)add(found)
  }
}

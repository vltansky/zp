import {finish} from './startupWork.ts'
import {cafeFor} from './cafes.ts'
import {bookshop,leshchynskyiBuilding,leshchynskyiShops,pliatskyBays,pliatskyDoor,pliatskyNode,towerRetail} from './avenueEvenPlan.ts'
import {centres} from './centrePlan.ts'
import type { Building, City, Item, Point } from './types.ts'
import {distance, inside, nearest} from './planar.ts'
import {buildingTenant,frontageSource} from './eraShops.ts'
import {indexProspect,prospectBays} from './prospectBays.ts'
// The facade renderer reads the prospect bays beside the mapped fronts.
export {prospectFill} from './prospectBays.ts'

export interface Frontage {center:number; width:number; name:string; source:Item|Building; unsigned?:boolean; portal?:boolean}
export function isFlagman(source:Frontage['source']):boolean {
  return 'node' in source&&source.node===8374415744
}

export function shopDoor(shop:Frontage):number {
  // Custom storefronts share the surveyed door with paving and interaction.
  // Signed metres from the fascia centre along the clockwise wall.
  if('fascia' in shop.source&&shop.source.fascia?.doorOffset!==undefined)
    return shop.center+shop.source.fascia.doorOffset
  const venue=cafeFor(shop.source)?.id
  if(venue==='ohara'||venue==='presto'||venue==='ryno'||venue==='virnyi')return shop.center
  if(venue==='meet-street')return shop.center+shop.width/2-.94
  if(shop.portal||venue==='weekend')return shop.center
  // The paving and terrace generator need the same right-hand entrance as the steps.
  if(venue==='la-rose')return shop.center+shop.width*.23
  if(venue==='espressio')return shop.center+shop.width/2-1.12
  if('node' in shop.source&&shop.source.node===bookshop.node)return shop.center-shop.width/2+bookshop.door
  if('node' in shop.source&&shop.source.node===pliatskyNode)return pliatskyDoor(shop.center,shop.width)
  if('node' in shop.source&&shop.source.node===towerRetail.allo.node)return towerRetail.allo.door
  if('node' in shop.source&&shop.source.node===towerRetail.gold.node)return towerRetail.gold.door
  const leshchynskyi='node' in shop.source&&leshchynskyiShops.get(shop.source.node!)
  if(leshchynskyi)return leshchynskyi.door
  return isFlagman(shop.source)?shop.center+1.42:shop.center-shop.width/2+.816
}

type FaceShops=Map<Point, Frontage[]>
export const shopfronts = new WeakMap<Building, FaceShops>()
// Era frontages without a known tenant and the bays of the Sobornyi rule
// (src/prospectBays.ts): paved like a shop, never signed.
const vacantFronts = new WeakMap<Building, FaceShops>()
export function pavedFronts(b:Building){
  const surveyed=surveyedFronts(b),prospect=prospectBays.get(b)
  if(!prospect)return surveyed
  const all=new Map(surveyed)
  for(const [a,list] of prospect)all.set(a,[...all.get(a)??[],...list])
  return all
}
function surveyedFronts(b:Building,surveyedOnly=false){
  const named=shopfronts.get(b),vacant=vacantFronts.get(b)
  if(!vacant)return named
  const all=new Map(named)
  for(const [a,list] of vacant){
    // Only surveyed openings keep their node in eraItems. Anonymous
    // approaches elsewhere may lead to the yard rather than a storefront.
    const visible=surveyedOnly?list.filter(f=>'node' in f.source&&f.source.node!==undefined):list
    if(visible.length)all.set(a,[...all.get(a)??[],...visible])
  }
  return all
}
// «Аристократ» 425071345 draws its own name on the pavilion frieze.
const customShops=new Set([5674899,163559970,425071345])
const excludedUses = new Set(['school','university','college','temple','church','hospital','train_station','garage','garages','shed','hut','roof','kiosk'])

interface Candidate {building:Building; a:Point; length:number; offset:number; score:number; source:Building|Item;name:string}
// The renderer's ring (ShapeUtils.isClockWise in x,z): wall and door edge indices refer to it.
export function clockwise(p:Point[]){
  const winding=p.reduce((sum,[x,z],i)=>sum+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0)
  return winding>0?p.slice().reverse():p
}
export function walls(b:Building){
  const p=b.p
  const ring=clockwise(p)
  return ring.map((a,i)=>{
    const end=ring[(i+1)%p.length]
    return {a,end,edge:i,length:distance(a,end)}
  // A surveyed portal can occupy a short chord in a curved curtain wall.
  // Keep the normal minimum width for every unassigned segment.
  }).filter(w=>w.length>3.66||w.length>=2.5&&centres.get(b.id)?.[0]===p.indexOf(w.a))
}

// A point mapped on the footway, off the facade, still names the nearest
// wall that faces it within this reach, but never across a carriageway or
// track and never from inside another footprint (a pavilion or kiosk).
export const snapReach=8
type Crossing=(a:Point,b:Point)=>boolean
type Nearby=(p:Point)=>Building[]
// A party wall has no street side: a step 1 m out from the frontage lands in
// the neighbour, so no door, pavement or approach fits. Without this, a
// footprint that abuts its neighbour can sign the shared wall (МЕБЛІЙОН 300567272).
// An outline nested in a larger one (Корчма 431675257 in the horse theatre)
// keeps its walls: the container is the ground around it, not a neighbour.
export function partyWall(b:Building,a:Point,end:Point,offset:number,nearby:Nearby){
  const length=distance(a,end),u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
  const probe:Point=[a[0]+u*offset-v,a[1]+v*offset+u]
  return nearby(probe).some(o=>o!==b&&o.id!==b.id&&inside(...probe,o.p)&&!b.p.every(q=>inside(...q,o.p)))
}
// Clipping at the city bounds creates a synthetic wall along the seam.
// Render pages draw the full edge-scenery outline instead, where that wall
// does not exist, so a sign placed on it would vanish (Семена at x -4650).
let seam:readonly number[]=[]
const clippedWall=(a:Point,end:Point)=>{
  const [west,north,east,south]=seam
  return a[0]===end[0]&&(a[0]===west||a[0]===east)||a[1]===end[1]&&(a[1]===north||a[1]===south)
}

function match(item:Item,nearby:Nearby,exempt:Set<number>,crossesRoad:Crossing){
  const around=nearby(item.p)
  let best:Candidate|undefined
  const indoor=around.some(b=>inside(...item.p,b.p))
  for(const b of around){
    if(exempt.has(b.id)||excludedUses.has(b.type)||b.abandoned||b.id>=426020119&&b.id<=426020139)continue
    // On 214 the 2011 bank steps and the later Laura arch both face the
    // square. The indoor pins project to the return and yard respectively.
    if(b.id===87150230&&b.p.length===6&&(item.node===1072820579||item.node===4320217706)){
      const a=b.p[0],length=distance(a,b.p[5])
      const offset=item.node===1072820579?length*19/24:2.195
      return {building:b,a,length,offset,score:0,source:item,name:item.name!}
    }
    const within=inside(...item.p,b.p)
    for(const {a,end,length} of walls(b)){
      if(clippedWall(a,end))continue
      const projection=nearest(...item.p,a,end)
      const d=distance(projection,item.p)
      if(d>(within?8.75:.45)){
        if(within||indoor||d>snapReach)continue
        // Outward side of the wall (walls() winds so the outside is on the left),
        // with the foot on the wall span or just past its end; the sign itself
        // is clamped inside the wall.
        const along=((item.p[0]-a[0])*(end[0]-a[0])+(item.p[1]-a[1])*(end[1]-a[1]))/length
        const facing=(end[0]-a[0])*(item.p[1]-a[1])-(end[1]-a[1])*(item.p[0]-a[0])>0
        if(!facing||along<-2||along>length+2||crossesRoad(item.p,projection))continue
      }
      const offset=distance(projection,a)
      const score=d+Math.max(0,1.58-Math.min(offset,length-offset))
      // add() clamps the sign off the corners; test where the glass will stand.
      const width=Math.min(length-.47,item.fascia?.width??Math.max(3.3,Math.min(item.name!.length*.39+1.12,6.95)))
      const center=Math.max(width/2+.19,Math.min(length-width/2-.19,offset))
      if(best&&score>=best.score||partyWall(b,a,end,center,nearby))continue
      best={building:b,a,length,offset,score,source:item,name:item.name!}
    }
  }
  return best
}

function bestWall(b:Building,roadDistance:(p:Point)=>number,name:string,nearby:Nearby) {
  let best:Candidate|undefined
  // An era name differs from the outline's current one; sign and source agree.
  const source=frontageSource(b,name)
  for(const {a,end,length} of walls(b)){
    if(clippedWall(a,end))continue
    const center:Point=[(a[0]+end[0])/2,(a[1]+end[1])/2]
    // Keep the portal, shop glass and approach on the same surveyed edge.
    // VARUS also has a door pin. Do not centre it over the next tenant.
    const plan=centres.get(b.id)
    if(plan&&a===b.p[plan[0]]&&end===b.p.at(plan[0]-1)){
      const pin=b.entrances?.find(p=>distance(nearest(...p,a,end),p)<.5)
      const offset=pin?distance(a,pin):length*plan[1]
      return {building:b,a,length,offset,score:0,source,name}
    }
    const score=roadDistance(center)-.22*Math.min(length,25)
    if(best&&score>=best.score||partyWall(b,a,end,length/2,nearby))continue
    best={building:b,a,length,offset:length/2,score,source,name}
  }
  return best
}

// Resolve once across tile boundaries. Prefer POIs on the actual wall, then interior points.
// Never repeat a building's own shop name around the block or infer a sign on an unrelated address.
export function indexShops(city:City,nearby:Nearby,roadDistance:(p:Point)=>number,crossesRoad:Crossing) {
  finish(shopSteps(city,nearby,roadDistance,crossesRoad))
}

export function* shopSteps(city:City,nearby:Nearby,roadDistance:(p:Point)=>number,crossesRoad:Crossing) {
  // Landmark models own their own signage. Build the exclusions per city
  // so adding a point on the map also removes its generated storefronts.
  const exempt=new Set(customShops)
  seam=city.bounds??[]
  for(const place of city.places)if(place.way!==undefined)exempt.add(place.way)
  const candidates:Candidate[]=[]
  for(const b of city.buildings){shopfronts.delete(b);vacantFronts.delete(b)}
  const add=(c:Candidate)=>{
    const {building:b,a,length,offset,name,source}=c
    const fronts=shopfronts.get(b)??new Map<Point, Frontage[]>()
    const face=fronts.get(a)??[]
    if([...fronts.values()].some(list=>list.some(f=>f.name===name)))return
    const bakery='node' in source&&source.node===pliatskyNode&&b.id===112577435&&a===b.p[0]
    const {first,end,total}=pliatskyBays
    const tower=b.id===towerRetail.building&&'node' in source
      ?[towerRetail.allo,towerRetail.gold].find(plan=>plan.node===source.node&&b.p[plan.from]===a):undefined
    const leshchynskyi=b.id===leshchynskyiBuilding&&'node' in source?leshchynskyiShops.get(source.node!):undefined
    const portal=b.id===1297695760&&(name==='Грация'||name==='Одиссей')
    const venueWidth=portal?5.98:cafeFor(source)?.width
    const surveyed=('fascia' in source?source.fascia?.width:undefined)??venueWidth??leshchynskyi?.width??tower?.width??('node' in source&&source.node===bookshop.node?bookshop.width:isFlagman(source)?7.9:undefined)
    const width=bakery?length*(end-first)/total:Math.min(length-.47,surveyed??Math.max(3.3,Math.min(name.length*.39+1.12,6.95)))
    const center=bakery?length*(first+end)/(2*total):Math.max(width/2+.19,Math.min(length-width/2-.19,leshchynskyi?.center??tower?.center??offset))
    if(face.some(f=>Math.abs(f.center-center)<(f.width+width)/2+.18))return
    face.push(portal?{center,width,name,source,portal}:{center,width,name,source})
    fronts.set(a,face)
    shopfronts.set(b,fronts)
  }
  for(const item of city.items){
    yield
    if(item.type!=='shop'||!item.name)continue
    const found=match(item,nearby,exempt,crossesRoad)
    if(found)candidates.push(found)
  }
  candidates.sort((a,b)=>a.score-b.score)
  candidates.forEach(add)
  // Tenants tagged on the outline itself (shop, cafe, bar, post office, hotel).
  const vacant:Candidate[]=[]
  for(const b of city.buildings){
    yield
    if(exempt.has(b.id)||excludedUses.has(b.type)||b.abandoned)continue
    let name=buildingTenant(b)
    if(name===undefined){
      // A named retail footprint without a shop tag keeps one entrance.
      // A mapped tenant takes priority over the less specific building
      // label. Clipping creates synthetic edges with no real entrance.
      if(!b.name||b.shop||b.type!=='retail'||shopfronts.has(b))continue
      const [west,north,east,south]=city.bounds
      if(b.p.some(([x,z])=>x===west||x===east||z===north||z===south))continue
      name=b.name
    }
    const found=bestWall(b,roadDistance,name||b.name||'',nearby)
    if(found&&name)add(found)
    else if(found)vacant.push(found)
  }
  const pave=(found:Candidate,item:Item|Building)=>{
    const {building:b,a,length,offset}=found,width=Math.min(length-.47,5.5)
    const center=Math.max(width/2+.19,Math.min(length-width/2-.19,offset))
    const taken=(list?:Frontage[])=>list?.some(f=>Math.abs(f.center-center)<(f.width+width)/2+.18)
    if(taken(shopfronts.get(b)?.get(a))||taken(vacantFronts.get(b)?.get(a)))return
    const fronts=vacantFronts.get(b)??new Map<Point, Frontage[]>()
    fronts.set(a,[...fronts.get(a)??[],{center,width,name:'',source:item}])
    vacantFronts.set(b,fronts)
  }
  for(const item of city.items){
    yield
    if(item.type!=='frontage')continue
    const found=match({...item,name:''},nearby,exempt,crossesRoad)
    if(found)pave(found,item)
  }
  for(const found of vacant)pave(found,found.building)
  yield* indexProspect(city,walls,b=>exempt.has(b.id)||excludedUses.has(b.type)||!!b.abandoned||!!b.party,
    (b,a)=>visibleFronts(b)?.get(a),(b,a,end,offset)=>partyWall(b,a,end,offset,nearby))
}

// Edge scenery swaps a bounds-clipped outline for its full copy on render
// pages only. Fronts are keyed by the clipped object and wall start point, so
// carry each to the full wall that contains its centre, or the page draws no glass.
// Match per front, not per wall: simplifying the clipped ring can drop a
// near-collinear corner, so one clipped wall may span two full walls
// (98944313 at the Borodinskyi west seam). qa/storefrontPages.spec.ts checks none stay behind.
const frontReach=.25
export function transferFronts(from:Building,to:Building){
  for(const map of [shopfronts,vacantFronts]){
    const fronts=map.get(from)
    if(!fronts)continue
    const moved:FaceShops=new Map()
    for(const [a,list] of fronts){
      const end=walls(from).find(w=>w.a===a)?.end
      if(!end)continue
      const length=distance(a,end),u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
      for(const f of list){
        const point:Point=[a[0]+u*f.center,a[1]+v*f.center]
        const wall=walls(to).find(w=>distance(nearest(...point,w.a,w.end),point)<frontReach&&
          (w.end[0]-w.a[0])*u+(w.end[1]-w.a[1])*v>0)
        if(!wall)continue
        const center=distance(wall.a,nearest(...point,wall.a,wall.end))
        moved.set(wall.a,[...moved.get(wall.a)??[],{...f,center}])
      }
    }
    map.set(to,moved)
  }
}

// Surveyed street only. A paved apron elsewhere can also belong to a
// yard entrance. Keep blank displays out of the named tenant and café indexes.
const surveyedAvenue=new Set([47497952,430218954,516064592])
const stalevariv=new Set([1328912591,1297695760,164367186,312042987,47497171,47497172,47497173,47497162,47497164,194517341])
export function visibleFronts(b:Building){
  if(stalevariv.has(b.id))return surveyedFronts(b)
  return surveyedAvenue.has(b.id)?surveyedFronts(b,true):shopfronts.get(b)
}

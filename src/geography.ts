import {indexAlleyEnds} from './alleyPlan.ts'
import {rows} from './passageRows.ts'
import {courtArches,indexCourtArches,inCourtArch,cafeBlocked,steelBlocked,steelGround,steelId,type CourtArch} from './courtyardArchPlan.ts'
import {parkGround} from './parkPlan.ts'
import {arcadeGround} from './arcadePlan.ts'
import {resolvedOutlines} from './outlines.ts'
import {SignalNetwork} from './signalPlan.ts'
import {indexBulbs} from './lampField.ts'
import {linkTrams,type TramTie} from './tramSupports.ts'
import {planSupports} from './trolleySupports.ts'
import type {TreeRow} from './treeSurvey.ts'
import {councilGround,planterBlocked} from './civicPlan.ts'
import {casterMargin} from './groundShade.ts'
import {shoreline} from './shoreline.ts'
import {planDoors,type Door,type DoorPlan} from './doorPlan.ts'
import {courtRoads} from './islandCourt.ts'
import {parkingCandidates,carBlocked,type ParkedCar} from './parking.ts'
import {connectWires,type WireSpan} from './trolley.ts'
import {railings} from './restaurantCourt.ts'
import {passages,platform} from './platforms.ts'
import {planStop} from './stopPlan.ts'
import {crossing,type Crossing} from './crossings.ts'
import {detailBlocked,spans,type MapDetail} from './mapDetail.ts'
import {stairGrade} from './culturePlan.ts'
import {grounds} from './footballPlan.ts'
import {damLevel,damGround,damName} from './damba.ts'
import {destination} from './blockLayout.ts'
import {schoolAlignment,courtDrive,alignNeighbour} from './courtPlan.ts'
import {indexShops} from './storefronts.ts'
import {entrances} from './entrances.ts'
import type {Area,Building,City,Item,Point,Road} from './types.ts'
export const size=128
export const key=(i:number,j:number)=>i*65536+j
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export const distance=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1])
export function random(seed:number) {
  // Same tile, same street furniture even after eviction or teleportation.
  let a=(seed|0)^0x92d68ca2
  return ()=>{a^=a<<13;a^=a>>>17;a^=a<<5;return (a>>>0)/4294967296}
}
export function nearest(x:number,z:number,a:Point,b:Point):Point {
  const dx=b[0]-a[0],dz=b[1]-a[1]
  const u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1)
  return [a[0]+dx*u,a[1]+dz*u]
}
export function inside(x:number,z:number,ps:Point[]) {
  let yes=false
  for(let i=0,j=ps.length-1;i<ps.length;j=i++){
    const [ax,az]=ps[i],[bx,bz]=ps[j]
    if((az>z)!=(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
  }
  return yes
}
export function inArea(x:number,z:number,a:Area) {
  return inside(x,z,a.p)&&!a.holes?.some(h=>inside(x,z,h))
}
const isPath=(r:Road)=>['footway','pedestrian','path','cycleway','steps','track','bridleway'].includes(r.type)
export const isRail=(r:Road)=>r.type==='tram'||r.type==='rail'
export const isDrive=(r:Road)=>!isRail(r)&&!isPath(r)
function bounds(ps:Point[]) {
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  for(const [x,z] of ps){l=Math.min(l,x);t=Math.min(t,z);r=Math.max(r,x);b=Math.max(b,z)}
  return [l,t,r,b]
}
export interface Edge {wires?:WireSpan[];a:Point;b:Point;r:Road;start:number;len:number;total:number}
export type Cell={bulbs?:Point[];tramTies?:TramTie[];treeRows?:TreeRow[];casters:Building[];water:ReturnType<typeof shoreline>[];walks:Door[];parked:ParkedCar[];crossings:Crossing[];crowns?:string;details:MapDetail[];covers:MapDetail[];solids:MapDetail[];buildings:Building[];walls:Building[];roads:Road[];edges:Edge[];areas:Area[];items:Item[];i:number;j:number}
export class World {
  cells=new Map<number,Cell>()
  bridges=new Map<Road,[number,number]>()
  treeNodes=new Map<string,[string,number,number|null]>()
  readonly owners=new WeakMap<Building,number>()
  city:City
  signals?:SignalNetwork
  doors:DoorPlan
  readonly steel?:CourtArch
  approaches:ReturnType<typeof entrances>
  constructor(city:City) {
    if(city.buildings.some(b=>b.id===164372305)&&!city.roads.some(r=>r.id===courtDrive.id)){
      city={...city,places:city.places.map(destination),buildings:city.buildings.map(alignNeighbour),roads:[...city.roads.map(schoolAlignment),courtDrive]}
    }
    // Mesh, collision, ambient shading and entrance planning must all
    // see the same exterior before any of the spatial indexes are built.
    city={...city,buildings:resolvedOutlines(city.buildings),roads:courtRoads(city)}
    this.city=city
    // Doors, parking and movement must all see the same through routes.
    indexCourtArches(city)
    const steel=city.buildings.find(b=>b.id===steelId)
    if(steel)this.steel=courtArches.get(steel)
    this.approaches=entrances(city.buildings,this.height)
    const visit=(ps:Point[],fn:(cell:Cell)=>void,margin=3)=>{
      const [l,t,r,b]=bounds(ps)
      for(let i=Math.floor((l-margin)/size);i<=(r+margin)/size;i++)
        for(let j=Math.floor((t-margin)/size);j<=(b+margin)/size;j++)fn(this.at(i,j))
    }
    const indexDetail=(d:MapDetail)=>{
      const [l,t,r,b]=bounds(d.p)
      this.near((l+r)/2,(t+b)/2).details.push(d)
      // Include the full gallery and its paved apron on neighbouring pages.
      if(d.portal||platform(d.id)){
        visit(d.p,c=>{c.covers.push(d);c.solids.push(d)},22)
        return
      }
      // A waiting position can be 6 m off centre and the exit up to
      // 10 m longer. Include the footway and its texture gutter.
      if(['kiosk','playground','pitch','shelter','bus_stop','signal','gate','waste_disposal'].includes(d.kind))
        visit(d.p,c=>c.covers.push(d),d.kind==='bus_stop'?20:9)
      // Collision membership survives mesh eviction and crosses page seams.
      if(['fence','wall','kiosk','shelter','bus_stop'].includes(d.kind))
        visit(d.p,c=>c.solids.push(d),d.kind==='kiosk'?7:4)
    }
    for(const item of city.details??[])for(const d of spans(item))indexDetail(d)
    for(const a of city.areas){
      const water=a.type==='water'?shoreline(a):undefined
      visit(a.p,c=>{
        c.areas.push(a)
        if(water)c.water.push(water)
      })
    }
    for(const b of city.buildings){
      const [l,t,r,h]=bounds(b.p)
      const owner=this.near((l+r)/2,(t+h)/2)
      owner.buildings.push(b)
      this.owners.set(b,key(owner.i,owner.j))
      visit(b.p,c=>c.walls.push(b))
      visit(b.p,c=>c.casters.push(b),casterMargin)
    }
    // Preserve OSM identity separately. Decode estimated crowns only when
    // their owning page streams, not during initial city deserialization.
    for(const [i,j,encoded] of city.trees?.pages??[])this.at(i,j).crowns=encoded
    // A row may cross several cells. Index the line with a gutter, then
    // each page owns only the inferred stems inside its half-open bounds.
    for(const row of city.trees?.rows??[])visit(row.p,c=>(c.treeRows??=[]).push(row),5)
    for(const [x,z,form,id,h] of city.trees?.nodes??[])this.treeNodes.set(x+','+z,[form,id,h])
    for(const o of city.items)this.near(...o.p).items.push(o)
    const wired:Edge[]=[],tracks:Edge[]=[],lit:Edge[]=[]
    for(const r of city.roads) {
      const last=r.p[r.p.length-1]
      if(r.bridge)this.bridges.set(r,[this.height(...r.p[0]),this.height(...last)])
      let sum=0
      const total=r.p.reduce((s,p,i)=>i?s+distance(p,r.p[i-1]):0,0)
      const touched=new Set<Cell>()
      for(let i=1;i<r.p.length;i++){
        const a=r.p[i-1],b=r.p[i],len=distance(a,b)
        if(len<.01)continue
        const edge={a,b,r,start:sum,len,total}
        if(r.trolley||r.w>=5.5&&isDrive(r))lit.push(edge)
        if(r.trolley)wired.push(edge)
        if(r.type==='tram')tracks.push(edge)
        visit([a,b],c=>{c.edges.push(edge);touched.add(c)},Math.max(20,r.w*.6+8));sum+=len
      }
      touched.forEach(c=>c.roads.push(r))
    }
    connectWires(wired)
    // Project after all roads are indexed. Terrain textures have a one metre
    // gutter, and a single crossing can affect both sides of a tile boundary.
    for(const o of city.items)if(o.type==='crossing'){
      const {edge,d,q}=this.street(...o.p,false,true)
      if(!edge||edge.r.bridge||d>edge.r.w*.6)continue
      const c=crossing(o,q,edge,this.near(...o.p).edges)
      visit([q],cell=>cell.crossings.push(c),c.half*1.25+7)
    }
    // Reserve stop footprints after the road and crossing indices are complete.
    // Existing surveyed structures retain priority over inferred placements.
    if(city.buildings.some(b=>b.id===428980449))for(const rail of railings)indexDetail(rail)
    if(this.steel){
      const {x,z,u,v}=this.steel
      // Limit this period railing to the stretch visible in the street photo.
      const p:Point[]=[-15,15].map(t=>[x+t*u-24.85*v,z+t*v+24.85*u])
      for(const r of spans({id:'190/rail',kind:'fence',fenceType:'railing',height:.94,p}))indexDetail(r)
    }
    for(const r of passages)indexDetail(r)
    const stops=city.items.filter(n=>n.type==='bus_stop')
    for(const node of stops){
      const stop=planStop(this,node,stops)
      if(stop)indexDetail(stop)
    }
    // Anchor the vehicle once, but retain its collider across seams and tile eviction.
    for(const car of parkingCandidates(this))visit([[car.x,car.z]],c=>c.parked.push(car),5)
    indexShops(city,p=>this.near(...p).walls,p=>this.street(...p,false,true).d)
    // Shop spans and parked car collisions must already be known. A drawn
    // approach belongs to every page it crosses, even without its building.
    this.doors=planDoors(this)
    for(const doors of this.doors.values())for(const d of doors){
      if(d.to)visit([d.p,d.to],cell=>cell.walks.push(d))
    }
    // Mapped and inferred entrances both take priority over end-wall finishes.
    indexAlleyEnds(this)
    // Pole positions depend on finished entry walks and parked cars.
    planSupports(this,wired)
    linkTrams(this,tracks)
    indexBulbs(this,lit)
    // Additional posts must respect completed walks, parking and stop shelters.
    if(city.signals)this.signals=new SignalNetwork(this,indexDetail)
  }
  at(i:number,j:number):Cell {
    const k=key(i,j)
    let c=this.cells.get(k)
    if(!c){c={i,j,casters:[],water:[],walks:[],parked:[],crossings:[],details:[],covers:[],solids:[],buildings:[],walls:[],roads:[],edges:[],areas:[],items:[]};this.cells.set(k,c)}
    return c
  }
  near(x:number,z:number){return this.at(Math.floor(x/size),Math.floor(z/size))}
  height=(x:number,z:number)=>{
    const {x:x0,z:z0,step,nx,nz,h}=this.city.terrain
    const u=clamp((x-x0)/step,0,nx-1.00001),v=clamp((z-z0)/step,0,nz-1.00001)
    const i=u|0,j=v|0,k=i+j*nx,fx=u-i,fz=v-j
    return grounds(x,z,damLevel(x,z,(h[k]*(1-fx)+h[k+1]*fx)*(1-fz)+(h[k+nx]*(1-fx)+h[k+nx+1]*fx)*fz))
  }
  deck(e:Edge,t:number){
    const [a,b]=this.bridges.get(e.r)!
    return a+(b-a)*(e.start+e.len*t)/e.total
  }
  ground=(x:number,z:number,previous?:number)=>{
    let y=stairGrade(x,z,this.height(x,z),this.height)
    y=parkGround(x,z,y,this.height)
    y=councilGround(x,z,y,this.height)
    y=arcadeGround(x,z,y,this.height)
    if(this.steel)y=steelGround(this.steel,x,z,y,this.height)
    for(const a of this.approaches)y=a.ground(x,z,y)
    // A nearest-point radius makes a rounded cap several metres beyond a deck.
    // Blend at the actual abutment, keeping the centre of the deck full height.
    if(x>2730&&x<3190&&z>1640&&z<2020)y=damGround(x,z,y,previous)
    const base=y
    for(const e of this.near(x,z).edges)if(e.r.bridge&&e.r.name!==damName&&isDrive(e.r)&&e.len>0){
      const dx=x-e.a[0],dz=z-e.a[1],u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
      const along=dx*u+dz*v,side=Math.abs(dx*v-dz*u)
      const outside=Math.max(0,-along,along-e.len,side-e.r.w/2-1.65)
      if(outside>=2.5)continue
      const t=outside/2.5,weight=1-t*t*(3-2*t)
      const deck=this.deck(e,clamp(along/e.len,0,1))+.15
      y=Math.max(y,base+(deck-base)*weight)
    }
    return y
  }
  street(x:number,z:number,named=false,drive=false){
    let best:Edge|undefined,d=Infinity,q:Point=[x,z]
    for(const e of this.near(x,z).edges){
      if((named&&!e.r.name)||(drive&&!isDrive(e.r)))continue
      const p=nearest(x,z,e.a,e.b),dd=distance(p,[x,z])
      if(dd<d){best=e;d=dd;q=p}
    }
    return {edge:best,d,q}
  }
  wet(x:number,z:number) {
    const c=this.near(x,z)
    return c.water.some(hit=>hit(x,z))&&!c.edges.some(e=>e.r.bridge&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+1.5)
  }
  wall(x:number,z:number,radius:number,cameraY?:number) {
    const [l,t,r,b]=this.city.bounds
    if(x<l+1||x>r-1||z<t+1||z>b-1)return true
    if(planterBlocked(x,z,radius))return true
    for(const a of this.approaches)if(a.blocked(x,z,radius))return true
    const cell=this.near(x,z)
    for(const car of cell.parked)if(carBlocked(car,x,z,radius))return true
    for(const item of cell.solids)if(detailBlocked(item,x,z,radius))return true
    for(const w of cell.walls){
      const arch=courtArches.get(w)
      if(arch){
        if(arch.style==='cafe'&&cafeBlocked(arch,x,z,radius))return true
        if(arch.grand&&steelBlocked(arch,x,z,radius))return true
        if(inCourtArch(arch,x,z,radius,this.height,cameraY))continue
        const group=rows.get(w)
        if(group?.some((a,i)=>i>0&&inCourtArch(a,x,z,radius,this.height,cameraY)))continue
      }
      if(inside(x,z,w.p))return true
      for(let i=0,j=w.p.length-1;i<w.p.length;j=i++){
        const a=w.p[i],b=w.p[j]
        if(x<Math.min(a[0],b[0])-radius||x>Math.max(a[0],b[0])+radius||z<Math.min(a[1],b[1])-radius||z>Math.max(a[1],b[1])+radius)continue
        if(distance(nearest(x,z,a,b),[x,z])<radius)return true
      }
    }
    return false
  }
}

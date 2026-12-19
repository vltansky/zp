import {damYards13Bay,damYards13Stair,medvedieva7} from './damYards13Court.ts'
import {quarter16Entries} from './quarter16Entries.ts'
import {pivdenna3a,pivdenna3aGuard,pivdenna3aStair} from './quarter18.ts'
import {piv11Doors,pivdennoukrainska11} from './quarter19.ts'
import {academy226,academyStair} from './academy226Plan.ts'
import {fanatskaLibrary,fanatskaLibraryStair} from './damYards09LibraryPlan.ts'
import {metal17a,metal17aStair,sobornyi175,sobornyi175Doors} from './quarter12.ts'
import {dontsova6,romashkaStair} from './gagarina129Plan.ts'
import {honcharenka11,honcharenkaShop} from './quarter21.ts'
import {fanatska21,fanatska21Stair} from './quarter08.ts'
import {fanatska14a,fanatska14aRail,fanatska14aStair,glinkaId,glinkaRearEdge,glinkaServiceFlight,glinkaServiceLanding,glinkaServiceRoom} from './quarter07.ts'
import {lyceum79,lyceum79Stair} from './quarter20.ts'
import {clinic7,clinic7ColumnDepth,clinic7Columns,clinic7Stair} from './quarter22ClinicPlan.ts'
import {sonechkoBuilding,sonechkoRail,sonechkoStair} from './sonechkoPlan.ts'
import {medvedevaCheek,medvedevaDepth,medvedevaPorchId,medvedevaStair} from './metalYardsMedvedeva.ts'
import {damYardsEntryEdge,damYardsSideCanopy,damYardsSideStair,damYardsStair,damYardsWing,damYardsWings} from './damYardsPlan.ts'
import {alefFront,alefPassage,onAlefWalk} from './alefFront.ts'
import {facadeEntry} from './stairBays.ts'
import {arborDepth,arborPosts} from './courtPlan.ts'
import {instituteColumnDepth,instituteColumns,instituteId,instituteRail,instituteStair} from './institutePlan.ts'
import {osnovaId,osnovaPlanter} from './edu/osnovaPlan.ts'
import {eduStairs} from './edu/index.ts'
import type {Building, Elevation} from './types.ts'

export interface Staircase {edge:number; center:number; width:number; landing:number; count:number; rise:number; flare?:number}
export const hallRails={offset:3.64,depth:5.62,length:2.36}
export const walkEnd=(id:number)=>id===163557381?24.5:22.6
export const studentHalls=new Map([[163557381,22],[163557382,19]])
// Keep all eight shafts on the landing and reserve the central bay as a passage.
export const maharColumns=(w:number)=>Array.from({length:8},(_,i)=>(i-3.5)*(w-2.28)/7)
export const znuPosts=[-7.2,-6.25,-.48,.48,6.25,7.2]
export const znuPostDepth=1.48
// Width and tread counts fit the local terrain at each entrance. Both
// collision and the visible stairs use the original map edge orientation.
export const campusStairs=new Map<number,Staircase>([
  // Footway 354521241 meets the final edge at this fraction measured from vertex zero.
  [60905887,{edge:19,center:.61633442,width:16.4,landing:2.52,count:8,rise:.22}],
  [242350182,{edge:37,center:.5,width:25,landing:2,count:13,rise:0}],
  [60905957,{edge:3,center:.5,width:10,landing:1.6,count:4,rise:0}],
  [60905894,{edge:2,center:.5,width:8,landing:1.6,count:4,rise:.82}],
  [60905952,{edge:11,center:.5,width:11,landing:1.6,count:7,rise:0}],
  [60905920,{edge:6,center:.5,width:9,landing:1.6,count:5,rise:0}]
])
// Landing masks are shared by terrain painting and vegetation placement.
// The photos show the surface, its outer extent is estimated in metres.
export const schoolCourts=new Map([
  [379096451,{width:24,depth:11,ink:'#004752'}],
  [103801287,{width:10.4,depth:13,ink:'#0014cf'}],
  [273097791,{width:19,depth:10,ink:'#004456'}]
])
export const stairs=new Map<number,Staircase>([
  ...campusStairs,
  [lyceum79,lyceum79Stair],
  [academy226,academyStair],
  [fanatskaLibrary,fanatskaLibraryStair],
  [fanatska21,fanatska21Stair],
  [pivdenna3a,pivdenna3aStair],
  [fanatska14a,fanatska14aStair],
  [metal17a,metal17aStair],
  [honcharenka11,honcharenkaShop],
  [dontsova6,romashkaStair],
  [clinic7,clinic7Stair],
  [sonechkoBuilding,sonechkoStair],
  // Photographed stairs, estimated bays. The rise is relative to mean
  // footprint grade, including the half-metre slope away from school 65.
  [379096451,{edge:7,center:.5,width:4.08,landing:1.62,count:6,rise:.31}],
  [103801287,{edge:10,center:.5,width:4.2,landing:1.93,count:7,rise:.92}],
  [273097791,{edge:5,center:.5,width:6.4,landing:2.14,count:5,rise:.75}],
  // The uphill chord is 90 cm above mean grade before the four treads.
  [768655275,{edge:12,center:.5,width:6.7,landing:1.32,count:4,rise:1.5}],
  // Door sills use the mean building grade. The pavement falls away
  // by 73 and 46 cm respectively at the foot of these two approaches.
  [3999289,{edge:4,center:.5,width:5.8,landing:1.28,count:5,rise:0}],
  [163552853,{edge:5,center:.5,width:13.6,landing:1.44,count:3,rise:0}],
  // The archive shows one deep entrance. Its exact bay is inferred
  // from the street-facing recess of each of the two identical plans.
  [163557381,{edge:10,center:.48,width:5.8,landing:2.15,count:7,rise:1.2}],
  [163557382,{edge:2,center:.48,width:5.8,landing:2.15,count:7,rise:1.1}],
  // Terrain at the foot is 1.06 m below the mean of the long courtyard wing.
  [60905925,{edge:7,center:.5,width:23,landing:2.53,count:10,rise:-.36}],
  [127596501,{edge:5,center:.5,width:35,landing:2.72,count:4,rise:1.08}],
  [9298377,{edge:7,center:.681,width:12.5,landing:1.35,count:6,rise:-.16}],
  [52501586,{edge:0,center:.5,width:37,landing:2.9,count:9,rise:1.17}],
  [instituteId,instituteStair],
  [5674898,{edge:9,center:.5,width:16.68,landing:3.38,count:14,rise:1.3}],
  [156580012,{edge:21,center:.5,width:21,landing:1.5,count:11,rise:1}],
  ...eduStairs
])
export const tread=.34,riser=.15
// Only measured approaches use the local pavement. Other doors retain their shared building datum.
const toeAlignedEntrances=new Set([
  academy226,lyceum79,fanatska21,pivdenna3a,honcharenka11,dontsova6,fanatska14a,fanatskaLibrary,sobornyi175,metal17a,pivdennoukrainska11
])

// Mean building grade can leave a drop where the last step meets the yard.
// Set both the visible treads and the contact heights from the local toe.
export function floorAboveStairToe(x:number,z:number,u:number,v:number,height:Elevation,stairs:Staircase){
  const toe=stairs.landing+stairs.count*tread
  return height(x-v*toe,z+u*toe)+stairs.count*riser
}
export const krutLanding=.661,krutCheek=.792,krutStairs=4
export const krutDepth=krutLanding+tread*(krutStairs-1)
// The barber occupies the first of ten bays. Keep the threshold attached
// to this sloping frontage even if the footprint is adjusted.
export function barberLanding(length:number):Staircase{
  return {edge:0,center:(.73+(length-1.46)/20)/length,width:2.54,landing:1.01,count:1,rise:.31}
}
// At the western portal the path surface is the third step down. A flat
// fourth slab would cut through the sloping path at its downhill edge.
export const lyceumLastTread=(s:Staircase)=>s.center<.5?s.count-1:s.count
// Use the outer rail and masonry cheek dimensions for both collisions and rendering.
// The downhill cheek runs to the last tread, beyond the short landing.
export function lyceumSides(s:Staircase){
  return s.center<.5?{offset:1.76,width:.187,depth:s.landing}
    :{offset:s.width/2+.257,width:.514,depth:s.landing+s.count*tread}
}
// Both porches occupy the closing edge. The terrain drops nearly two metres
// along this wall, so geometry and collision must share distinct landing heights.
export function lyceumSteps(width:number):Staircase[]{
  return [
    {edge:7,center:4.3/width,width:3.68,landing:2.38,count:3,rise:1.52},
    {edge:7,center:1-4.3/width,width:3.22,landing:.81,count:8,rise:.38}
  ]
}
// TV5 at 03:37 places the dark door after two bays. At 00:36–41 four
// barred windows separate the two long-wing portals. Their absolute
// offsets are a fit to the footprint, shared with collision and path masks.
export function porches(edge:number,length:number):Staircase[]{
  const n=Math.round(length/3.36)
  return (edge===1?[2]:[1,6]).map(i=>({
    edge,center:(.475+(i+.5)*(length-.95)/n)/length,width:1.64,landing:.54,count:0,rise:.018
  }))
}
type Rect=[lateral:number,outward:number,width:number,depth:number]

class Approach {
  buildingId:number
  x:number;z:number;u:number;v:number
  floor:number
  solids:Rect[]=[]
  alefLength=0
  steps?:Staircase
  constructor(b:Building,edge:number,height:Elevation,door?:Staircase){
    this.buildingId=b.id
    const [x,z]=b.p[(edge+1)%b.p.length],[bx,bz]=b.p[edge]
    const w=Math.hypot(bx-x,bz-z),s=door??stairs.get(b.id)
    this.steps=s&&edge===s.edge?s:undefined
    this.u=(bx-x)/w;this.v=(bz-z)/w
    this.x=x+(bx-x)*(this.steps?.center??.5)
    this.z=z+(bz-z)*(this.steps?.center??.5)
    this.floor=b.p.reduce((h,p)=>h+height(...p),0)/b.p.length+(this.steps?.rise??0)
    const add=(...r:Rect)=>this.solids.push(r)
    if(b.id===clinic7&&this.steps){
      for(const column of clinic7Columns)add(column,clinic7ColumnDepth,.5,.5)
    }
    if(this.steps&&(toeAlignedEntrances.has(b.id)||quarter16Entries.has(b.id)))
      this.floor=floorAboveStairToe(this.x,this.z,this.u,this.v,height,this.steps)
    const yard=quarter16Entries.get(b.id)?.find(entry=>entry===door)
    if(yard?.cheek){
      const depth=yard.landing+yard.count*tread
      for(const side of [-1,1])add(side*(yard.width+yard.cheek)/2,depth/2,yard.cheek,depth)
    }
    if(b.id===pivdenna3a&&this.steps){
      // The front guards and the step contact remain solid across all LODs.
      const {inner,outer,thickness}=pivdenna3aGuard
      for(const side of [-1,1]){
        add(side*(inner+outer)/2,this.steps.landing,outer-inner,thickness)
        add(side*outer,this.steps.landing/2,thickness,this.steps.landing)
      }
    }
    if(b.id===academy226&&this.steps)for(const k of [-1,1])add(k*4.71,.96,.07,1.26)
    if(b.id===metal17a&&this.steps){
      const s=this.steps
      // The landing rails flank the flight. Keep the open stair axis
      // walkable and reserve the rail spans even at the distant LOD.
      for(const side of [-1,1]){
        const end=side>0?w*(1-s.center)-.5:w*s.center-.5
        const start=s.width/2+.06
        add(side*(end+start)*.5,s.landing,end-start,.095)
      }
    }
    if(b.id===fanatska14a&&this.steps){
      const {offset,length}=fanatska14aRail
      add(offset,length/2,.076,length)
    }
    if(b.id===glinkaId){
      const room=glinkaServiceRoom(w),landing=glinkaServiceLanding,flight=glinkaServiceFlight
      add(room.x-w/2,room.d*.5,room.w,room.d)
      add(landing.x-w/2,landing.d*.5,landing.w,landing.d)
      add((flight.low+flight.high-w)*.5,flight.d,flight.low-flight.high,flight.width)
    }
    if(b.id===medvedieva7&&door){
      this.floor=height(this.x,this.z)+door.rise
      const {offset,width,depth}=damYards13Bay
      add(offset*w,depth/2,width,depth)
    }
    if(b.id===medvedevaPorchId&&door){
      this.floor=height(this.x,this.z)+door.rise
      const {offset,width}=medvedevaCheek,depth=medvedevaDepth(door,tread)
      for(const side of [-1,1])add(side*offset,depth/2,width,depth)
    }
    if(b.id===damYardsWing&&door){
      // Page eviction must not open a route through the two visible annexes.
      this.floor=height(this.x,this.z)+door.rise
      if(door.center===damYardsStair(w).center){
        for(const wing of damYardsWings(w,door.center*w))add((wing.a+wing.b)*.5-door.center*w,wing.depth*.5,wing.b-wing.a,wing.depth)
      }else{
        const {posts,depth,foot}=damYardsSideCanopy
        for(const u of posts)add(u,depth,foot,foot)
      }
    }
    if(studentHalls.has(b.id)&&s){
      for(const dir of [-1,1])add(dir*2.76,s.landing*.5,.28,s.landing)
      add(0,.09,s.width,.18)
      for(const dir of [-1,1])add(dir*hallRails.offset,hallRails.depth,hallRails.length,.064)
    }
    if(s&&b.id===osnovaId){
      const {offset,depth,width,length}=osnovaPlanter
      for(const side of [-1,1])add(side*offset,depth,width+.09,length+.08)
    }
    if(s&&b.id===103801287){
      for(const dir of [-1,1])add(dir*(s.width/2+.27),s.landing/2,.54,s.landing)
    }
    if(b.id===60905887&&s){
      for(const x of znuPosts)add(x,znuPostDepth,.46,.46)
      for(const k of [-1,1])add(k*(s.width/2-.14),s.landing+s.count*tread/2,.08,s.count*tread)
    }
    if(b.id===sonechkoBuilding&&this.steps){
      const end=sonechkoStair.landing+tread*(sonechkoStair.count-1)
      for(const side of [-1,1])add(side*sonechkoRail,(end+.24)/2,.06,end-.24)
    }
    if(b.id===118587614&&door){
      this.floor=height(this.x,this.z)+door.rise
      for(const side of [-1,1])add(side*krutCheek,krutDepth/2,.16,krutDepth)
    }
    if(b.id===164372316)add(0,.133,2.3,.266)
    if(b.id===138150860&&door){
      this.floor=height(this.x,this.z)+door.rise
      // Locate each post relative to this door so it remains solid across tile boundaries.
      if(edge===1)for(const u of arborPosts)add(u-door.center*w,arborDepth,.073,.073)
      add(0,.056,1.46,.112)
      for(const k of [-1,1])add(1.088*k,.084,.733,.168)
    }
    if(b.id===118587605&&door){
      const {offset,width,depth}=lyceumSides(door)
      for(const k of [-1,1])add(k*offset,depth/2,width,depth)
    }
    if(b.id===alefFront.id){
      this.alefLength=w
      add(0,alefFront.depth,w+.106,.106)
      const {end,railEnd}=alefPassage
      add(w/2+(end+railEnd)/2,alefFront.depth,railEnd-end+.106,.106)
    }
    if(b.id===instituteId){
      const {start,end,depth}=instituteRail
      add((start+end)/2,depth,end-start,.055)
      for(const column of instituteColumns)add(column,instituteColumnDepth,1.16,1.14)
      add(0,.13,3.33,.26)
    }
    if(b.id===127596501)for(const x of maharColumns(w))add(x,1.42,1.86,1.86)
    if(b.id===5674898){
      for(let i=0;i<6;i++)add(1.42+i*(w-2.84)/5-w/2,2.27,1.88,1.95)
      add(-8.13,3.81,.06,.06)
    }
    if(b.id===156580012){
      if(this.steps)add(0,.68,4.56,1.36)
      else {
        for(const dir of [-1,0,1])add(dir*(w/2-.5),2.18,1.54,1.76)
        // The raised galleries terminate at the rail. Leave the central
        // platform unblocked, as it is reached via the broad staircase.
        add(0,1.482,w-.94,2.964)
      }
    }
  }
  paved(x:number,z:number){
    if(this.alefLength){
      const u=(x-this.x)*this.u+(z-this.z)*this.v-this.alefLength/2
      const d=(z-this.z)*this.u-(x-this.x)*this.v
      return d>=-17&&d<=14&&u>=-68&&u<=6&&onAlefWalk(u,d)
    }
    const s=this.steps
    if(!s||Math.abs(x-this.x)>28||Math.abs(z-this.z)>28)return false
    const u=Math.abs((x-this.x)*this.u+(z-this.z)*this.v)
    const d=(z-this.z)*this.u-(x-this.x)*this.v
    if(d<0)return false
    const court=schoolCourts.get(this.buildingId)
    if(court&&d<=court.depth&&u<=court.width/2)return true
    if(d<s.landing+tread*s.count+.25&&u<(s.width+(s.flare??.14)*s.count)*.5+.2)return true
    if(!studentHalls.has(this.buildingId))return false
    return d>=1.8&&d<=walkEnd(this.buildingId)&&u<(d<7.7?4:1.7)
  }
  ground(x:number,z:number,y:number){
    const s=this.steps
    if(!s||Math.abs(x-this.x)>22||Math.abs(z-this.z)>22)return y
    const a=(x-this.x)*this.u+(z-this.z)*this.v
    const d=(z-this.z)*this.u-(x-this.x)*this.v
    const last=this.buildingId===118587605?lyceumLastTread(s):s.count
    if(d<0||d>s.landing+tread*last)return y
    const step=Math.max(0,Math.ceil((d-s.landing)/tread))
    if(Math.abs(a)>(s.width+(s.flare??.14)*step)*.5)return y
    return Math.max(y,this.floor-step*riser)
  }
  blocked(x:number,z:number,r:number) {
    // The school railing spans the entire frontage, beyond the ordinary
    // doorway radius. Test its full length even at the far corners.
    if(this.buildingId!==alefFront.id&&this.buildingId!==instituteId&&(Math.abs(x-this.x)>26+r||Math.abs(z-this.z)>26+r))return false
    const a=(x-this.x)*this.u+(z-this.z)*this.v
    const d=(z-this.z)*this.u-(x-this.x)*this.v
    for(const [u,v,w,h] of this.solids){
      const dx=Math.max(0,Math.abs(a-u)-w*.5),dz=Math.max(0,Math.abs(d-v)-h*.5)
      if(dx*dx+dz*dz<r*r)return true
    }
    // Larger collision hulls belong to vehicles. Keep them below the first stair.
    const s=this.steps
    return !!s&&r>.65&&Math.abs(a)<(s.width+(s.flare??.14)*s.count)*.5+r&&d>-r&&d<s.landing+tread*s.count+r
  }
}

// Collision must survive visual tile eviction. Reconstruct it once from the same oriented edges as the renderer.
export function entrances(buildings:Building[],height:Elevation){
  const list:Approach[]=[]
  for(const b of buildings){
    for(const door of quarter16Entries.get(b.id)??[])list.push(new Approach(b,door.edge,height,door))
    const s=stairs.get(b.id)
    if(b.id===medvedieva7){
      list.push(new Approach(b,damYards13Stair.edge,height,damYards13Stair))
      continue
    }
    if(b.id===pivdennoukrainska11){
      for(const door of piv11Doors)list.push(new Approach(b,door.edge,height,door))
      continue
    }
    const medvedeva=medvedevaStair(b)
    if(medvedeva){
      list.push(new Approach(b,medvedeva.edge,height,medvedeva))
      continue
    }
    // No surveyed entrance coordinates for No 3. Its two long walls use
    // the same fallback bays as the renderer and the paved approaches.
    if(b.id===118587614&&b.p.length===8&&!b.entrances?.length&&!b.material){
      for(const edge of [6,2]){
        const [x,z]=b.p[edge],a=b.p[edge+1]
        const n=Math.floor(Math.hypot(x-a[0],z-a[1])/3.44)
        for(let i=0;i<n;i++)if(facadeEntry(n,i,b.p.length-edge-2)){
          list.push(new Approach(b,edge,height,{edge,center:(i+.5)/n,width:1.44,
            landing:krutLanding,count:krutStairs,rise:riser*krutStairs}))
        }
      }
      continue
    }
    if(b.id===damYardsWing){
      const [a,b2]=b.p.slice(damYardsEntryEdge,damYardsEntryEdge+2)
      const length=Math.hypot(b2[0]-a[0],b2[1]-a[1])
      for(const door of [damYardsStair(length),damYardsSideStair(length)]){
        list.push(new Approach(b,damYardsEntryEdge,height,door))
      }
      continue
    }
    if(b.id===164372316){
      const [[x,z],[a,c]]=b.p
      list.push(new Approach(b,0,height,barberLanding(Math.hypot(x-a,z-c))))
      continue
    }
    if(b.id===164433990){
      for(const edge of [0,1]){
        const [x,z]=b.p[edge],w=Math.hypot(b.p[edge+1][0]-x,b.p[edge+1][1]-z)
        const center=edge===0?10.884/w:1-8.027/w
        list.push(new Approach(b,edge,height,{edge,center,width:2.52,landing:.77,count:1,rise:edge===0?.141:.523}))
      }
      continue
    }
    if(b.id===138150860&&b.p.length===6){
      for(const edge of [0,1]){
        const [x,z]=b.p[edge],a=b.p[edge+1]
        for(const door of porches(edge,Math.hypot(x-a[0],z-a[1])))list.push(new Approach(b,edge,height,door))
      }
      continue
    }
    if(b.id===118587605&&b.p.length===8){
      const w=Math.hypot(b.p[0][0]-b.p[7][0],b.p[0][1]-b.p[7][1])
      for(const door of lyceumSteps(w))list.push(new Approach(b,door.edge,height,door))
      continue
    }
    if(b.id===alefFront.id){
      list.push(new Approach(b,alefFront.edge,height))
      continue
    }
    if(b.id===glinkaId)list.push(new Approach(b,glinkaRearEdge,height))
    if(b.id===sobornyi175){
      for(const door of sobornyi175Doors)list.push(new Approach(b,door.edge,height,door))
    }
    if(!s)continue
    for(const edge of b.id===156580012?[19,21,23]:[s.edge]){
      if(b.p[edge]&&b.p.length>1)list.push(new Approach(b,edge,height))
    }
  }
  return list
}

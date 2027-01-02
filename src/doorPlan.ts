import {tread} from './entrances.ts'
import {schools} from './schoolSites.ts'
import {postFeet,railDepth,vaultBlock} from './porchPlan.ts'
import {shkilna7} from './places/scenery/shkilnaPlan.ts'
import {clearThreshold,facadeEntry} from './stairBays.ts'
import {courtArches} from './courtyardArchPlan.ts'
import {rows} from './passageRows.ts'
import {distance,inArea,inside,nearest,within,type Edge,type World} from './geography.ts'
import {precast} from './bond.ts'
import {sobornyi155Wings} from './quarter20.ts'
import {steps} from './islandCourt.ts'
import {lassaliaBlock,lassaliaDoors} from './lassaliaCourt.ts'
import {profiles,cornices,delegated} from './profiles.ts'
import {estimatedFloors,pairedStairs} from './residential.ts'
import {clockwise,shopfronts,visibleFronts,walls} from './storefronts.ts'
import {paved} from './groundGrid.ts'
import type {Building,Point} from './types.ts'

type Wall=ReturnType<typeof walls>[number]
export interface Door {p:Point;to?:Point;posts?:[Point,Point];rails?:[Point,Point][];source:'school'|'setback'|'mapped'|'plan'|'path'|'lane'|'wing'|'frontage'|'facade'|'type'}
export type DoorPlan=Map<Building,Door[]>

function clear(world:World,p:Point,q:Point){
  const len=distance(p,q)
  if(Math.abs(world.height(...p)-world.height(...q))>.24*len)return false
  // The ordinary clearance radius counts as a vehicle on stairs. Probe
  // with pedestrian clearance only on the steps of this exact doorway.
  const stairs=world.approaches.find(a=>Math.abs(a.x-p[0])<.011&&Math.hypot(a.x-p[0],a.z-p[1])<.01)?.steps
  const foot=stairs?stairs.landing+stairs.count*tread+.8:0
  for(let s=.85;s<=len;s+=.38){
    const x=p[0]+(q[0]-p[0])*s/len,z=p[1]+(q[1]-p[1])*s/len
    if(world.wall(x,z,s<foot?.55:.74)||world.wet(x,z))return false
    const cell=world.near(x,z)
    if(cell.areas.some(a=>a.type==='parking'&&inArea(x,z,a)))return false
    if(cell.covers.some(d=>(d.kind==='pitch'||d.kind==='playground')&&inArea(x,z,{type:d.kind,p:d.p})))return false
    if(cell.edges.some(e=>within(x,z,e.a,e.b,e.r.w/2+.8)&&['rail','tram','primary','secondary','tertiary'].includes(e.r.type)))return false
  }
  return true
}

const along=({a,end,length}:Wall,p:Point)=>((end[0]-a[0])*p[0]+(end[1]-a[1])*p[1])/length
function gap(f:Wall,p:Point,q:Point){
  return ((f.a[1]-f.end[1])*(q[0]-p[0])+(f.end[0]-f.a[0])*(q[1]-p[1]))/f.length
}
// Pinned footway tunnels leave the stair rows of a slab intact. Other
// passages replace the surveyed ground floor, so their doors stay manual.
function sealed(b:Building){
  return courtArches.has(b)&&!rows.get(b)?.every(a=>a.paved)
}

function blocked(b:Building,f:Wall,p:Point){
  const offset=distance(p,f.a)
  return offset<2||f.length-offset<2||shopfronts.get(b)?.get(f.a)?.some(s=>Math.abs(s.center-offset)<s.width/2+1.8)||
    !!rows.get(b)?.some(a=>[0,a.length].some(d=>distance(p,[a.x+a.v*d,a.z-a.u*d])<a.half+2))
}

function projection(world:World,f:Wall,p:Point,lane:boolean,reach=14){
  let best=Infinity,to:Point|undefined
  for(const {a,b,r,len} of world.near(...p).edges){
    if(r.bridge||r.id<0||r.type!=='service'&&(lane||!['footway','pedestrian','path'].includes(r.type)))continue
    const q=nearest(...p,a,b),d=distance(p,q)
    if(d>reach||d>=best||gap(f,p,q)<d*.91)continue
    if(lane&&(d<r.w/2+1.3||len<4||Math.abs(along(f,[b[0]-a[0],b[1]-a[1]]))<len*.91))continue
    best=d;to=q
  }
  if(best>1)return to
}

function target(world:World,f:Wall,p:Point,lane:boolean,reach=14){
  const to=projection(world,f,p,lane,reach)
  if(to&&clear(world,p,to))return to
}

function terminals(world:World,b:Building,faces:Wall[]){
  const doors:Door[]=[]
  for(const f of faces){
    if(f.length<6)continue
    const center:Point=[(f.a[0]+f.end[0])/2,(f.a[1]+f.end[1])/2]
    const seen=new Set<Edge>()
    for(const cell of new Set([f.a,center,f.end].map(p=>world.near(...p))))for(const edge of cell.edges){
      const {a,b:end,r,start,total,len}=edge
      if(r.id<0||r.bridge||!(r.type==='footway'||r.type==='path'||r.type==='steps')||seen.has(edge))continue
      seen.add(edge)
      for(const [q,back] of [[a,end],[end,a]]){
        if(q===a?start>0:start+len<total-.01)continue
        const p=nearest(...q,f.a,f.end)
        if(distance(p,q)>3.5||gap(f,p,q)<-.1||gap(f,q,back)<len*.74||blocked(b,f,p))continue
        if(doors.some(d=>distance(d.p,p)<4)||!clear(world,p,q))continue
        doors.push({source:'path',p,to:distance(p,q)>.75?q:undefined})
      }
    }
  }
  return doors
}

// On a slightly skewed, fully served facade one end can fall just
// outside the centreline cutoff. Measure to the asphalt edge only if
// one straight segment serves the entire row, never across a fork.
function setback(world:World,f:Wall,count:number,b:Building){
  const row:Door[]=[]
  let lane
  for(let i=0;i<count;i++){
    const t=(i+.5)/count
    const p:Point=[f.a[0]+(f.end[0]-f.a[0])*t,f.a[1]+(f.end[1]-f.a[1])*t]
    const {edge,d,q}=world.street(...p,false,true)
    if(!edge||edge.r.type!=='service'||edge.r.id<0||edge.r.bridge||edge.r.w>=5.4)return
    if(lane&&lane!==edge)return
    lane=edge
    const alignment=Math.abs((edge.b[0]-edge.a[0])*(f.end[0]-f.a[0])+
      (edge.b[1]-edge.a[1])*(f.end[1]-f.a[1]))/(edge.len*f.length)
    if(edge.len<f.length*.75||alignment<.99||gap(f,p,q)<d*.978)return
    if(d-edge.r.w/2>14||d<edge.r.w/2+1.3||blocked(b,f,p)||!clear(world,p,q))return
    row.push({p,to:q,source:'setback'})
  }
  return row
}

function supportPairs(world:World,b:Building,faces:Wall[],doors:Door[]){
  if(b.id===vaultBlock){
    for(const d of doors){
      const f=faces.find(f=>distance(d.p,nearest(...d.p,f.a,f.end))<.03)
      if(!d.to||!f)continue
      const u=(f.end[0]-f.a[0])/f.length,v=(f.end[1]-f.a[1])/f.length
      const front=postFeet(d.p,u,v),back=postFeet(d.p,u,v,railDepth)
      d.rails=front.map((p,i)=>[back[i],p])
    }
    return
  }
  if(sealed(b)||visibleFronts(b)?.size)return
  // Shkilna 7 draws its own doors straight onto the pavement (docs/places/shkilna.md).
  if(b.id===shkilna7&&b.p.length===4)return
  if(b.id!==52500958&&(b.type!=='apartments'||b.levels!==5&&!precast(b)))return
  for(const d of doors){
    if(!d.to||d.source==='type'||distance(d.p,d.to)<5.4)continue
    const f=faces.find(f=>distance(d.p,nearest(...d.p,f.a,f.end))<.03)
    if(!f||blocked(b,f,d.p))continue
    const feet=postFeet(d.p,(f.end[0]-f.a[0])/f.length,(f.end[1]-f.a[1])/f.length)
    if(feet.some(p=>world.wall(...p,.29)||Math.abs(world.height(...p)-world.height(...d.p))>.2||
      distance(p,nearest(...p,d.p,d.to!))<.58))continue
    d.posts=feet
  }
}

// Do not guess a frontage from the OSM ring's starting vertex. A regular
// slab must have exactly one long side served by a continuous parallel lane.
function laneDoors(world:World,b:Building,faces:Wall[]){
  // Splitting the return of an L leaves a short, shared end wall on
  // the longer wing. Only accept a full row verified against the lane.
  const split=!!b.party&&b.p.length===5&&faces.length===5
  if(!b.number||!split&&(faces.length!==4||b.p.length!==4))return []
  const candidates:Door[][]=[]
  const extended:Door[][]=[]
  for(const [i,f] of faces.entries()){
    if(f.length<30||b.party?.includes(f.a)&&b.party.includes(f.end))continue
    if(!split){
      const depth=faces[(i+1)%4].length
      if(depth<9||depth>19||Math.abs(f.length-faces[(i+2)%4].length)>1)continue
    }
    const count=Math.max(2,Math.round(f.length/20))
    const row:Door[]=[]
    let skipped=0
    for(let j=0;j<count;j++){
      const t=(j+.5)/count
      const p:Point=[f.a[0]+(f.end[0]-f.a[0])*t,f.a[1]+(f.end[1]-f.a[1])*t]
      // A through sidewalk replaces one stair bay, not the whole courtyard row.
      if(rows.get(b)?.some(a=>a.trim&&a.paved&&(distance(p,a.front)<a.half+2||distance(p,a.back)<a.half+2))){
        skipped++
        continue
      }
      if(blocked(b,f,p))break
      const to=target(world,f,p,true)
      if(!to)break
      row.push({p,to,source:'lane'})
    }
    if(row.length&&row.length+skipped===count)candidates.push(row)
    else if(!split&&b.type==='apartments'&&!precast(b)&&!sealed(b)){
      const alt=setback(world,f,count,b)
      if(alt)extended.push(alt)
    }
  }
  if(!candidates.length&&extended.length===1)return extended[0]
  return candidates.length===1?candidates[0]:[]
}

// A bent footprint can have several independent stair rows. Only accept
// whole rows on the inhabited depth of a wing, never its blank end wall.
function wingDoors(world:World,b:Building,faces:Wall[]):Door[]{
  if(!b.number||b.type!=='apartments'||b.p.length<5||b.party||sealed(b))return []
  const rows:{ux:number;uz:number;doors:Door[]}[]=[]
  for(const f of faces){
    if(f.length<16)continue
    const ux=(f.end[0]-f.a[0])/f.length,uz=(f.end[1]-f.a[1])/f.length
    const at=(t:number):Point=>[f.a[0]+t*(f.end[0]-f.a[0]),f.a[1]+t*(f.end[1]-f.a[1])]
    const count=Math.round(f.length/((b.levels??5)>=8?23:20))
    const doors:Door[]=[]
    for(let i=0;i<count;i++){
      const p=at((i+.5)/count)
      const rear=faces.find(g=>{
        if(g===f)return false
        const q=nearest(...p,g.a,g.end),d=distance(p,q)
        return d>=9&&d<=19&&gap(f,q,p)>.997*d&&inside((q[0]+p[0])/2,(q[1]+p[1])/2,b.p)
      })
      // A parallel lane behind this same section makes the choice
      // ambiguous even when the opposite wall extends into another wing.
      if(!rear||blocked(b,f,p)||projection(world,rear,nearest(...p,rear.a,rear.end),true))break
      const to=target(world,f,p,true)
      if(!to)break
      doors.push({p,to,source:'wing'})
    }
    if(doors.length!==count)continue
    // A short driveway pointing at a single bay is weak evidence. Require
    // a parallel service lane over at least three quarters of the face.
    let hits=0
    for(let i=0;i<12;i++)if(projection(world,f,at((i+.5)/12),true))hits++
    if(hits>=9)rows.push({ux,uz,doors})
  }
  return rows.filter(a=>!rows.some(b=>a.ux*b.ux+a.uz*b.uz<-.95)).flatMap(r=>r.doors)
}

// A partial service road can establish the stair side without establishing
// a direct pavement to each door. Never lay paths based on this vote.
function stairFrontage(world:World,b:Building,faces:Wall[]):Door[]{
  const candidates:Door[][]=[]
  for(const f of faces){
    if(f.length<38||f.length<Math.max(...faces.map(w=>w.length))*.73)continue
    const at=(t:number):Point=>[f.a[0]+(f.end[0]-f.a[0])*t,f.a[1]+(f.end[1]-f.a[1])*t]
    let hits=0
    for(let j=0;j<16;j++){
      const p=at((j+.5)/16)
      const serves=world.near(...p).edges.some(({a,b:end,r,len})=>{
        if(r.type!=='service'||r.bridge||r.id<0||len<3)return false
        if(Math.abs(along(f,[end[0]-a[0],end[1]-a[1]]))<len*.91)return false
        const q=nearest(...p,a,end),d=distance(p,q)
        if(d>19||d<r.w/2+.9||gap(f,p,q)<d*.97)return false
        for(let s=1;s<d;s+=.8){
          const x=p[0]+(q[0]-p[0])*s/d,z=p[1]+(q[1]-p[1])*s/d
          if(world.wall(x,z,.38)||world.wet(x,z))return false
        }
        return true
      })
      if(serves)hits++
    }
    if(hits<9)continue
    // Preserve the previous seven-bay module on the supported side,
    // including window and lamp alignment across changes of detail.
    const bays=Math.floor(f.length/3.17)
    const row:Door[]=[]
    for(let k=2;k<bays;k+=7){
      const p=at((k+.5)/bays)
      if(!blocked(b,f,p))row.push({p,source:'frontage'})
    }
    candidates.push(row)
  }
  return candidates.length===1?candidates[0]:[]
}

// Short spurs to an existing parallel path. Reject a path on the far
// side of a driveway even when it would be within the distance limit.
function pathLink(world:World,f:Wall,p:Point){
  let best=9,to:Point|undefined
  const edges=world.near(...p).edges
  for(const {a,b,r,len} of edges){
    if(r.bridge||!['footway','pedestrian','path'].includes(r.type)||len<4||
      Math.abs(along(f,[b[0]-a[0],b[1]-a[1]]))<len*.9)continue
    const q=nearest(...p,a,b),d=distance(p,q)
    if(d>=best||d<r.w/2+1||gap(f,p,q)<d*.91||!clear(world,p,q))continue
    if(world.crossesRoad(p,q))continue
    best=d;to=q
  }
  return to
}

// The renderer can already show a door on a facade without an address
// plan. Accept only its existing bay, with a clear parallel lane or path outside.
// Feeding these links back into the facade would erase doors on other wings.
function facadeWalks(world:World,b:Building,faces:Wall[]){
  const links:Door[]=[]
  const wings=sobornyi155Wings(b)
  if(!wings&&(b.type!=='apartments'||!b.number||b.party||sealed(b)||visibleFronts(b)?.size))return links
  const levels=b.levels??estimatedFloors(b)??b.guess??(b.height?Math.round(b.height/3.2):5)
  if(levels<2)return links
  const outline=clockwise(b.p)
  for(const f of faces){
    // The tiered building restarts the bay numbering on each inner wall.
    const wing=wings?.find(({ring},i)=>ring[i?2:0]===f.a&&ring[i?3:1]===f.end)
    if(wings&&!wing)continue
    const ring=wing?.ring??outline
    const count=Math.floor(f.length/(levels>5?3.17:3.44))
    for(let i=0;i<count;i++){
      if(!facadeEntry(count,i,wing?ring.indexOf(f.a):f.edge,ring))continue
      const t=(i+.5)/count
      const p:Point=[f.a[0]+(f.end[0]-f.a[0])*t,f.a[1]+(f.end[1]-f.a[1])*t]
      if(Math.hypot(p[0],p[1]+144)<120||blocked(b,f,p))continue
      // Keep links in sync with the unpinned doors on the original grid.
      if(!clearThreshold(...p,(f.end[0]-f.a[0])/f.length,(f.end[1]-f.a[1])/f.length,(x,z,r)=>world.wall(x,z,r),(x,z)=>world.wet(x,z)))continue
      const lane=wing?undefined:target(world,f,p,true)
      const e=lane&&world.street(...lane).edge
      const to=lane&&e&&distance(p,lane)<=13&&e.r.type==='service'&&e.len>=10&&e.r.w<5.4&&
        distance(p,lane)>=e.r.w/2+2.45?lane:pathLink(world,f,p)
      if(!to)continue
      if(links.some(d=>d.to&&distance(d.to,to)<4))continue
      links.push({p,to,source:'facade'})
    }
  }
  return links
}

// Estimated stair doors by building type, only along Sobornyi prospekt
// (docs/places/type-doors.md). This deliberately overrides the frontage rule
// above: the owner chose a typical section module over leaving the yard
// blank. Every door still needs a clear pedestrian link off the yard side.
const avenueReach=200
type AvenueSeg={ax:number;az:number;dx:number;dz:number;invLenSq:number;minX:number;maxX:number;minZ:number;maxZ:number}
type AvenueIndex={segs:AvenueSeg[];minX:number;maxX:number;minZ:number;maxZ:number}
const avenues=new WeakMap<World,AvenueIndex>()
function avenueGap(world:World,p:Point,limit=Infinity){
  let index=avenues.get(world)
  if(!index){
    const segs:AvenueSeg[]=[]
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity
    for(const r of world.city.roads){
      if(!/Соборн/.test(r.name??''))continue
      for(let i=1;i<r.p.length;i++){
        const a=r.p[i-1],b=r.p[i],ax=a[0],az=a[1],bx=b[0],bz=b[1],dx=bx-ax,dz=bz-az
        const sMinX=Math.min(ax,bx),sMaxX=Math.max(ax,bx),sMinZ=Math.min(az,bz),sMaxZ=Math.max(az,bz)
        if(sMinX<minX)minX=sMinX;if(sMaxX>maxX)maxX=sMaxX;if(sMinZ<minZ)minZ=sMinZ;if(sMaxZ>maxZ)maxZ=sMaxZ
        segs.push({ax,az,dx,dz,invLenSq:1/(dx*dx+dz*dz||1),minX:sMinX,maxX:sMaxX,minZ:sMinZ,maxZ:sMaxZ})
      }
    }
    index={segs,minX,maxX,minZ,maxZ}
    avenues.set(world,index)
  }
  const px=p[0],pz=p[1]
  if(limit<Infinity&&(px<index.minX-limit||px>index.maxX+limit||pz<index.minZ-limit||pz>index.maxZ+limit))return {d:Infinity,at:undefined}
  let best2=limit<Infinity?limit*limit:Infinity,best=limit,axBest=0,azBest=0,found=false
  const segs=index.segs
  for(let i=0;i<segs.length;i++){
    const s=segs[i]
    if(px<s.minX-best||px>s.maxX+best||pz<s.minZ-best||pz>s.maxZ+best)continue
    let u=((px-s.ax)*s.dx+(pz-s.az)*s.dz)*s.invLenSq
    if(u<0)u=0;else if(u>1)u=1
    const qx=s.ax+s.dx*u,qz=s.az+s.dz*u,ox=px-qx,oz=pz-qz,d2=ox*ox+oz*oz
    if(d2<best2){best2=d2;best=Math.sqrt(d2);axBest=qx;azBest=qz;found=true}
  }
  return {d:found?best:Infinity,at:found?[axBest,azBest] as Point:undefined}
}
const footprint=(p:Point[])=>Math.abs(p.reduce((s,[x,z],i)=>s+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0))/2
const centre=(p:Point[]):Point=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]
// A five-storey 'yes' near the avenue is a housing slab mapped without a
// use. Names, shops and amenities mark other uses, so those stay out.
export function typed(world:World,b:Building){
  if(!b.number||b.name||b.shop||b.amenity||b.tourism||b.party||sealed(b))return false
  if(b.type!=='apartments'&&b.type!=='residential'&&(b.type!=='yes'||(b.levels??0)<3))return false
  if(b.p.length<4||b.p.length>8||footprint(b.p)<250)return false
  return avenueGap(world,centre(b.p),avenueReach).d<=avenueReach
}
// Section module: Stalin-era walk-ups (up to four storeys) ~20 m, the
// five-storey slab ~16 m, nine storeys and more ~24 m per stair.
export const sectionModule=(levels:number)=>levels<=4?20:levels>=9?24:16
function typeDoors(world:World,b:Building,faces:Wall[]):Door[]{
  if(!typed(world,b))return []
  const levels=b.levels??estimatedFloors(b)??b.guess??5
  const module=sectionModule(levels)
  const {at:road}=avenueGap(world,centre(b.p))
  const rows:{doors:Door[];reach:number}[]=[]
  for(const f of faces){
    if(f.length<16)continue
    const ux=(f.end[0]-f.a[0])/f.length,uz=(f.end[1]-f.a[1])/f.length
    const mid:Point=[(f.a[0]+f.end[0])/2,(f.a[1]+f.end[1])/2]
    let nx=uz,nz=-ux
    if(inside(mid[0]+nx,mid[1]+nz,b.p)){nx=-nx;nz=-nz}
    // The avenue side carries the shops and the street door. Stairs open
    // to the yard, so skip any face that looks onto the prospekt.
    if(road&&((road[0]-mid[0])*nx+(road[1]-mid[1])*nz)/Math.max(distance(mid,road),1)>.3)continue
    const depth=faces.some(g=>{
      if(g===f)return false
      const q=nearest(...mid,g.a,g.end),d=distance(mid,q)
      return d>=9&&d<=19&&gap(f,q,mid)>.99*d&&inside((q[0]+mid[0])/2,(q[1]+mid[1])/2,b.p)
    })
    if(!depth)continue
    // A surveyed apron or court along this wall is a reviewed frontage.
    // Estimated doors there would cut its fences and links.
    if(Array.from({length:9},(_,i)=>(i+.5)/9).some(t=>paved(f.a[0]+(f.end[0]-f.a[0])*t+nx*1.5,f.a[1]+(f.end[1]-f.a[1])*t+nz*1.5)))continue
    const count=Math.max(1,Math.round(f.length/module))
    const doors:Door[]=[]
    let reach=0
    for(let i=0;i<count;i++){
      const p:Point=[f.a[0]+(f.end[0]-f.a[0])*(i+.5)/count,f.a[1]+(f.end[1]-f.a[1])*(i+.5)/count]
      if(blocked(b,f,p))continue
      const to=target(world,f,p,false,20)
      if(!to)continue
      reach+=distance(p,to)
      doors.push({p,to,source:'type'})
    }
    if(doors.length*2>=count)rows.push({doors,reach:reach/doors.length})
  }
  // One stair row per footprint. Of two sides, keep the shorter walk.
  rows.sort((a,b)=>b.doors.length-a.doors.length||a.reach-b.reach)
  return rows[0]?.doors??[]
}

// Reserve the same bay for the sign, steps and paving. Keep the first
// equal score in clockwise order so streamed pages agree on the entrance.
function schoolApproach(world:World,b:Building):Door|undefined{
  let best=Infinity,door:Door|undefined
  // Authored school steps own the entrance, even when a shorter route
  // exists on another wall. A path to an empty window is misleading.
  const porch=world.approaches.find(a=>a.buildingId===b.id&&a.steps)
  for(const f of walls(b)){
    const {a,end,length}=f
    if(length<10)continue
    const count=Math.floor(length/2.7)
    for(let j=1;j<count-1;j++){
      if(porch&&j>1)break
      const t=porch?porch.steps!.center:(j+.5)/count
      const p:Point=[a[0]+(end[0]-a[0])*t,a[1]+(end[1]-a[1])*t]
      if(porch&&distance(p,[porch.x,porch.z])>.01)continue
      if(blocked(b,f,p))continue
      for(const edge of world.near(...p).edges){
        const {r}=edge
        if(r.id<=0||r.bridge||!['footway','path','pedestrian','service'].includes(r.type))continue
        const to=nearest(...p,edge.a,edge.b),d=distance(p,to)
        if(d<=1||d>14)continue
        const alignment=gap(f,p,to)/d
        if(alignment<.91)continue
        // Prefer pedestrian paths and central bays on the long frontage.
        // A service lane can still win when it is substantially closer.
        const score=d+(r.type==='service'?5:0)+8*(1-alignment)+12*Math.abs(t-.5)-Math.min(4,length/15)
        if(score>=best||Math.abs(world.height(...p)-world.height(...to))>.14*d||!clear(world,p,to))continue
        best=score
        door={p,to,source:'school'}
      }
    }
  }
  return door
}

export function* planDoors(world:World){
  const walkPlans:DoorPlan=new Map()
  const plans:DoorPlan=new Map()
  const manual=new Set(world.city.places.map(place=>place.way))
  for(const b of world.city.buildings){
    yield
    // The tower replaces the shell but retains the mapped shop entrance.
    if((profiles.has(b.id)&&b.id!==163553722)||cornices.has(b.id)||delegated.has(b.id)||manual.has(b.id)||b.id===312042971)continue
    if(schools.has(b.id)&&!b.entrances?.length){
      const door=schoolApproach(world,b)
      if(door){
        const row=[door]
        plans.set(b,row)
        walkPlans.set(b,row)
      }
      continue
    }
    if(b.type!=='apartments'&&b.type!=='residential'&&!estimatedFloors(b)&&!typed(world,b))continue
    if((b.levels??2)<2||pairedStairs(b,b.p[0],b.p[1])!==undefined)continue
    const faces=walls(b)
    if(b.id===118587614&&b.p.length===8&&!b.entrances?.length&&!b.material){
      // The renderer and step collision already share these fallback bays.
      // Add only the clear inner-lane approaches without moving any door.
      const links:Door[]=[]
      const face=faces.find(f=>f.a===b.p[7]&&f.end===b.p[6])
      for(const stair of world.approaches){
        if(!face||stair.buildingId!==b.id)continue
        const p:Point=[stair.x,stair.z]
        if(distance(p,nearest(...p,face.a,face.end))>.03)continue
        const to=target(world,face,p,true)
        if(to)links.push({p,to,source:'wing'})
      }
      if(links.length)walkPlans.set(b,links)
      continue
    }
    const known=b.entrances?.length?b.entrances:b.id===lassaliaBlock?lassaliaDoors:steps.get(b.id)
    const doors:Door[]=[]
    if(known){
      for(const point of known){
        const face=faces.find(f=>distance(nearest(...point,f.a,f.end),point)<(b.entrances?.length ? .29 : 2))
        if(!face)continue
        const p=nearest(...point,face.a,face.end)
        if(b.entrances?.length)doors.push({p,source:'mapped',to:blocked(b,face,p)?undefined:target(world,face,p,false)})
        else doors.push({p,source:'plan'})
      }
    }else{
      const path=terminals(world,b,faces)
      doors.push(...(path.length?path:laneDoors(world,b,faces)))
      if(!doors.length&&precast(b))doors.push(...stairFrontage(world,b,faces))
      if(!doors.length)doors.push(...wingDoors(world,b,faces))
      if(!doors.length)doors.push(...typeDoors(world,b,faces))
    }
    if(doors.length){
      supportPairs(world,b,faces,doors)
      plans.set(b,doors)
      walkPlans.set(b,doors)
    }else if(!known){
      const links=facadeWalks(world,b,faces)
      if(links.length)walkPlans.set(b,links)
    }
  }
  return {plans,walkPlans}
}

const homes=new WeakMap<World,{c:Point,p:Point[]}[]>()
const yardReach=30
// A yard tree within 30 m of a typed avenue home: the class that gets
// lime-washed trunks (docs/places/yard-lime.md) and worn grove floors
// (docs/places/grove-wear.md).
export function yardTree(world:World,x:number,z:number){
  let list=homes.get(world)
  if(!list){
    list=world.city.buildings.filter(b=>typed(world,b)).map(b=>({p:b.p,c:centre(b.p)}))
    homes.set(world,list)
  }
  return list.some(({c,p})=>within(x,z,c,c,yardReach+90)&&
    p.some((a,i)=>within(x,z,a,p[(i+1)%p.length],yardReach)))
}
// Four in five yard trees are limed; the rest stand for trees skipped at
// the spring clean-up.
export function limed(world:World,x:number,z:number){
  return ((Math.round(x*7919+z*104729)>>>0)%5)!==0&&yardTree(world,x,z)
}

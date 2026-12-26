import {walkWidth} from './pavement.ts'
import {size,isDrive,inArea,distance,nearest,type Edge,type World,type Cell} from './geography.ts'
import {inCrossing} from './crossings.ts'
import {nearStem} from './stemClearance.ts'
import {streetFittings} from './streetFittings.ts'
import {parkWalks} from './parkWalks.ts'
import {boulevardCanopy} from './boulevardCanopy.ts'
import {blocksMemorialView} from './monumentPlan.ts'
import {onMemorialCourt} from './memorialCourtsPlan.ts'
import {insideGardenBed} from './civicGardenPlan.ts'
import {surveyedHome} from './surveyedHome.ts'
import type {Point} from './types.ts'

// The height raster locates a crown peak, not the foot of its trunk.
// Try short offsets first and retain the original owner at every LOD.
export function* crownOffsets(x:number,z:number,d:number):Generator<Point>{
  const i=Math.floor(x/size),j=Math.floor(z/size)
  for(const radius of [1.4,2.6,3.8]){
    if(radius>d*.46)break
    for(const [dx,dz] of directions){
      const u=x+dx*radius,v=z+dz*radius
      if(Math.floor(u/size)===i&&Math.floor(v/size)===j)yield [u,v]
    }
  }
}
const s=Math.SQRT1_2
const directions:Point[]=[[1,0],[-1,0],[0,1],[0,-1],[s,s],[-s,-s],[s,-s],[-s,s]]

const hard=new Set(['parking','square','pedestrian','flowerbed','playground','pitch','sand','water'])

// Keep ordinary offsets first. Only a peak over a road edge with a
// parallel footway can use the smaller clearance of a narrow verge.
function* sites(c:Cell,x:number,z:number,d:number):Generator<Point>{
  for(const p of crownOffsets(x,z,d)){
    if(!c.edges.some(e=>distance(p,nearest(...p,e.a,e.b))<e.r.w/2+1.25))yield p
  }
  for(const road of c.edges){
    if(!isDrive(road.r)||road.r.bridge||!road.len)continue
    const [a,b]=nearest(x,z,road.a,road.b)
    const length=Math.hypot(x-a,z-b),radius=road.r.w/2+.89
    if(!length||length>=radius||radius-length>d*.46)continue
    const p:Point=[a+(x-a)*radius/length,b+(z-b)*radius/length]
    let verge=false
    const blocked=c.edges.some(e=>{
      const path=e.r.type==='footway'
      const width=path?walkWidth(e.r,road.r.name==='Соборний проспект'):e.r.w
      const q=nearest(...p,e.a,e.b),gap=distance(p,q)-width/2
      if(gap<.86)return true
      if(!path||gap>=1.25||e.r.bridge||e.r.footway==='crossing')return false
      const dot=(e.b[0]-e.a[0])*(road.b[0]-road.a[0])+(e.b[1]-e.a[1])*(road.b[1]-road.a[1])
      if(Math.abs(dot)>.95*road.len*e.len&&(q[0]-p[0])*(p[0]-a)+(q[1]-p[1])*(p[1]-b)>0)verge=true
      return false
    })
    if(verge&&!blocked)yield p
  }
}

// A shifted stem must still pass the regular render checks. Reserve space
// for benches, neighbouring survey peaks and authored approaches as well.
export function* crownSites(w:World,c:Cell,x:number,z:number,d:number,shifted:Point[]){
  const original:Point=[x,z]
  if(w.wall(x,z,.2)||w.wet(x,z)||c.crossings.some(o=>inCrossing(o,x,z,1)))return
  for(const p of sites(c,x,z,d)){
    const [u,v]=p
    // Both owners reserve half the minimum spacing at the page boundary.
    if(Math.abs(u-(c.i+.5)*size)>size/2-1.65||Math.abs(v-(c.j+.5)*size)>size/2-1.65)continue
    if(shifted.some(q=>distance(p,q)<3.3)||nearStem(w,u,v,3.3,original))continue
    if(c.areas.some(a=>hard.has(a.type)&&inArea(u,v,a))||c.items.some(o=>distance(p,o.p)<3))continue
    if(c.crossings.some(o=>inCrossing(o,u,v,3))||c.walks.some(o=>o.to&&distance(p,nearest(u,v,o.p,o.to))<2))continue
    if(c.treeRows?.some(r=>r.stems.some(([a,b])=>Math.hypot(a-u,b-v)<3.3)))continue
    if(blocksMemorialView(u,v)||onMemorialCourt(u,v)||insideGardenBed(u,v))continue
    if(boulevardCanopy(w,c).some(t=>Math.hypot(t.x-u,t.z-v)<4))continue
    if(parkWalks(w,c).some(t=>Math.hypot(t.x-u,t.z-v)<3.3))continue
    if(streetFittings(w,c).some(t=>t.kind==='seat'&&Math.hypot(t.x-u,t.z-v)<2.2))continue
    yield p
  }
}

// Narrow roadside crowns on Peremohy. The widest card spans the entire
// supplied width, so keep its half-span and a wind margin off the wall.
export function columnWidth(w:World,x:number,z:number,h:number){
  if(h<10||!w.wall(x,z,h*.22))return 0
  for(const width of [4.6,4,3.6,3.2,2.9]){
    if(width<h*.17||width>h*.37)continue
    if(!w.wall(x,z,width/2+.18))return width
  }
  return 0
}

// A measured crown beside or over a roof from data/home_survey.py is a yard
// tree. Its trunk stands next to the wall, not a crown's width away. Any other
// building keeps the usual clearance.
const trunkGap=.95
export function yardStem(w:World,c:Cell,x:number,z:number,h:number):Point|undefined{
  let best=Infinity,stem:Point=[x,z]
  for(const b of c.buildings){
    const home=surveyedHome(b.id),reach=home?best:h*.22
    for(let i=0;i<b.p.length;i++){
      const q=nearest(x,z,b.p[i],b.p[(i+1)%b.p.length]),gap=Math.hypot(x-q[0],z-q[1])
      if(gap>=reach||gap>=best&&home)continue
      if(!home)return
      best=gap
      const inside=inArea(x,z,{type:b.type,p:b.p}),away=inside?-1:1
      stem=gap<.05||!inside&&gap>=trunkGap?[x,z]:[q[0]+(x-q[0])/gap*trunkGap*away,q[1]+(z-q[1])/gap*trunkGap*away]
    }
  }
  if(best===Infinity||distance(stem,[x,z])>4.5||w.near(...stem)!==c||w.wall(...stem,trunkGap-.1,undefined,false,undefined,false))return
  return stem
}

/** Leaves reach this part of a crown's nominal width on each side of the stem. */
const leafReach=.37
/** How far leaves may hang over a carriageway, short of the trolley wires. */
const overRoad=2.4
const steps=[1.42,1.3,1.18,1.08]

// Width of a kerbside crown that closes the row where there is room. It never
// grows into a wall, a balcony or the middle of a carriageway, and never shrinks.
export function openCrown(w:Pick<World,'wall'>,edges:readonly Edge[],x:number,z:number,width:number){
  const kerb=Math.min(Infinity,...edges.filter(e=>isDrive(e.r)).map(e=>distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2))
  for(const step of steps){
    const reach=width*step*leafReach
    // A balcony or a sill stands up to 1.2 m proud of the wall.
    if(reach<=kerb+overRoad&&!w.wall(x,z,reach+1.2,undefined,false,undefined,false))return width*step
  }
  return width
}

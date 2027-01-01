import {Box3,Frustum,MathUtils,Matrix4,type PerspectiveCamera,type Vector3} from 'three'
import {entryAltitude} from './overlookZoom.ts'
import {key,size} from './grid.ts'
import {closeFacades,stride} from './frontageLod.ts'
import {vista,across} from './damba.ts'
import type {World} from './geography.ts'

// Pure streaming decisions, shared by District and its tests.
export type Lod=0|1|2
// Godot's visibility ranges keep a state bit per instance: a shown range
// hides only past end + margin, a hidden one appears only inside end - margin
// (renderer_scene_cull.cpp, _visibility_range_check). A page that already
// exists here is the state bit. Promotion keeps the original boundary, so
// detail never arrives later than before. Demotion and eviction wait for the
// margin, which a walk along a 128 m boundary or a 20 m stride cannot cross back and forth.
export const hold=32
// Requests at or below this priority are built before an arrival's first frame.
export const urgent=147
// Cells whose rectangle lies this close to the player carry collision for
// Player.place: its spiral search reaches 27.6 m, plus the 2.8 m block margin.
export const anchor=32
// Half the horizontal view cone. 62° vertical at 16:10 spans 44° either side,
// 21:9 spans 55°. The rest covers the follow camera's offset and turns
// within one 0.25 rad yaw step of the streaming key.
const cone=1.15
// Cells outside the view cone queue after every visible cell within this
// distance, so the forward view completes first, as in Godot's cull-then-load order.
export const offscreen=180

export function lodAt(d:number,detail:number,prev?:Lod,margin=hold,mid=318):Lod{
  const lod:Lod=d<detail?0:d<mid?1:2
  if(prev===undefined||lod<=prev)return lod
  const relaxed=d-margin<detail?0:d-margin<mid?1:2
  return Math.max(prev,relaxed) as Lod
}

// Distance from (x, z) to the nearest point of cell (i, j).
export function rectDistance(x:number,z:number,i:number,j:number){
  const dx=Math.max(i*size-x,0,x-(i+1)*size),dz=Math.max(j*size-z,0,z-(j+1)*size)
  return Math.hypot(dx,dz)
}

// Whether the bounding circle of a cell at offset (dx, dz) from the viewer
// touches a horizontal cone around yaw (forward is +sin, -cos).
export function inView(dx:number,dz:number,yaw:number,half=cone){
  const d=Math.hypot(dx,dz),r=size*Math.SQRT1_2
  if(d<=r)return true
  const facing=(dx*Math.sin(yaw)-dz*Math.cos(yaw))/d
  return Math.acos(Math.max(-1,Math.min(1,facing)))-Math.asin(r/d)<half
}

// Lower runs first. Collision anchors precede everything, then the view
// cone by forward-weighted distance, then offscreen cells.
export function priority(x:number,z:number,i:number,j:number,yaw:number,near:boolean,replacing:boolean){
  const touch=rectDistance(x,z,i,j)
  if(touch<anchor)return touch
  const dx=(i+.5)*size-x,dz=(j+.5)*size-z,d=Math.hypot(dx,dz)
  const facing=(dx*Math.sin(yaw)-dz*Math.cos(yaw))/(d||1)
  const base=near?Math.min(100,d):d*(1-.36*facing)+(replacing?125:0)
  return base+(inView(dx,dz,yaw)?0:offscreen)
}

// Angular margin for loaded pages at the side and rear limits. The key
// changes every 0.25 rad, so looking around by ±0.15 rad can cross a step
// both ways. Facing is a cosine, so the margin must be an angle: at the
// side limit a 0.2 rad turn alone moves it by 0.37.
const turn=.4
const side=[.35,Math.cos(Math.acos(.35)+turn)],rear=[-.35,Math.cos(Math.acos(-.35)+turn)]
// The neighbourhood test of District.update. A loaded page is judged with
// every limit widened by the hold margins, so a stride or a turn back
// across a limit keeps it instead of releasing and rebuilding it.
export function wanted(d:number,facing:number,across:number,radius:number,reach:number,loaded:boolean){
  const m=loaded?hold:0,n=loaded?1:0
  return !(d>radius+52+m&&(d>reach+m||facing<side[n]||Math.abs(across)>292+m)||d>253+m&&facing<rear[n])
}

export interface Request {i:number;j:number;lod:Lod;architecture?:Lod;priority:number}
type Loaded={lod:Lod;architecture:Lod}

const none:ReadonlySet<number>=new Set()

// Street pages needed around a flying viewer. Map blocks carry the same roads,
// trees and walls beyond it, so pages only stay where balconies can be seen.
export const flightPages=(altitude:number)=>altitude<45?Infinity:Math.max(0,360*(1-(altitude-45)/200))

// The phone's default street view skips the outer ring of distant blocks.
// Preserve the near band, flight coverage and any tighter adaptive limit.
export const streetReach=(mobile:boolean,quality:number,scale:number)=>
  mobile&&quality===1?Math.min(.78,scale):scale

// The car can cover 4.2 m per simulation step on a slow display. A fixed
// time slice per frame gives the loader less time per metre just when it
// needs more. Cap catch-up work at 16 ms, even after a long suspension.
export function drivingBudget(speed:number,dt:number,urgentRoad=false,resident=false,distance=0,cap=16){
  // A partially assembled upgrade gets first place in the queue, but the old
  // surface still covers the car. Reserve catch-up time for missing roads.
  // Keep the full reserve for collision anchors and fade it towards the
  // arrival boundary. The speed floor still covers a fast approach.
  const reserve=urgentRoad&&!resident?200*MathUtils.clamp((urgent-distance)/(urgent-anchor),0,1):0
  // Keep full 16 ms catch-up for missing collision anchors; cap distant tiles under relief.
  const limit=urgentRoad&&!resident&&distance<anchor?16:cap
  return MathUtils.clamp(Math.max(reserve,Math.abs(speed)*4)*dt,1.2,limit)
}

// Which pages the viewer needs, and which of them must be (re)built. Pages
// missing from keep are released. Ahead holds worker-only prefetches.
// nearLimit caps the circular detail band outside the driving corridor.
export function select(world:World,pages:ReadonlyMap<number,Loaded>,x:number,z:number,yaw:number,quality:number,travel=yaw,nearLimit=Infinity,altitude=0,reachScale=1,limit=Infinity,driving=false,ring=1){
  const keep=new Set<number>(),queue:Request[]=[],ahead:Request[]=[]
  const east=Math.sin(travel),north=Math.cos(travel)
  const s=MathUtils.clamp(reachScale,.5,1)
  const radius=[315,475,640][quality]*s
  // Keep the opposite skyline visible through a narrow strip. Loading a
  // full 1 km disc would needlessly stream the entire valley behind us.
  const reach=radius+vista(x,z)*(quality===0?680:852)
  // From the air the slant range picks the detail, and no single street
  // front deserves full architecture any more.
  const low=altitude<40
  const close=low?closeFacades(world,x,z):none
  // A promoted frontage keeps full architecture until we are clearly past it.
  const wide=low?closeFacades(world,x,z,hold):none
  const detail=Math.min([130,168,194][quality],nearLimit)*ring
  // The ordinary view ends at radius + 52. Build actual street pages
  // beyond it along the road, including when the driver looks sideways.
  const handheld=Number.isFinite(nearLimit)
  const lead=driving&&!altitude?size*(handheld?1:1.5)*s:0
  const roadEnd=radius+52+lead
  const edge=Math.max(reach,lead?roadEnd:0)+hold
  for(let i=Math.floor((x-edge)/size);i<=(x+edge)/size;i++)for(let j=Math.floor((z-edge)/size);j<=(z+edge)/size;j++){
    const dx=(i+.5)*size-x,dz=(j+.5)*size-z,d=Math.hypot(dx,dz)
    const facing=(dx*Math.sin(yaw)-dz*Math.cos(yaw))/(d||1)
    const k=key(i,j),prev=pages.get(k)
    if(d>limit+(prev&&limit?hold:0))continue
    const near=close.has(k)||prev?.architecture===0&&prev.lod>0&&wide.has(k)
    const along=dx*east-dz*north
    const lateral=Math.abs(dx*north+dz*east)
    const road=lead>0&&along>0
    const margin=prev?hold:0
    const aheadOfCar=road&&lateral<size+margin&&d<=roadEnd+margin
    if(!aheadOfCar&&!near&&rectDistance(x,z,i,j)>=anchor&&!wanted(d,facing,across(x+dx,z+dz),radius,reach,!!prev))continue
    // The nearest corner can be 91 m closer than the centre. Allow for
    // that and a 20 m planning stride before shoots become visible at 120 m.
    const onRoute=road&&lateral<size*Math.SQRT1_2+(prev?.lod===0?hold:0)
    const full=onRoute?Math.max(detail,(handheld?220:240)*ring):detail
    const mid=ring<1?Math.max(full+32,Math.round(318*ring)):318
    // A tighter ring must not take the street from under the player.
    const lod=ring<1&&!altitude&&rectDistance(x,z,i,j)<anchor?0:lodAt(altitude?Math.hypot(d,altitude):d,full,prev?.lod,hold,mid)
    const forward=along/(d||1)
    if(lod===1&&forward>.45&&d-full<stride*1.5*forward){
      ahead.push({i,j,lod:0,architecture:0,priority:d})
    }
    keep.add(k)
    // Promote only the architecture. Road surfaces, vegetation and
    // street furniture keep the original budget on remote owner tiles.
    const architecture=near?0:lod
    if(!prev||prev.lod!==lod||prev.architecture!==architecture){
      // Don't put a full-detail upgrade on the road behind distant scenery
      // just because the tile already has a coarse representation.
      const rank=priority(x,z,i,j,yaw,near,!!prev)
      // A missing road surface has to beat a detail upgrade, including
      // when its centre is farther away but its corner is directly ahead.
      const gap=onRoute&&!prev?anchor+rectDistance(x,z,i,j)*.35:Infinity
      queue.push({i,j,lod,architecture,priority:aheadOfCar?Math.min(rank,gap,Math.max(anchor,d*.6)):rank})
    }
  }
  return {keep,queue,ahead}
}

const overlookFrustum=new Frustum(),overlookProjection=new Matrix4(),overlookBox=new Box3()

// The overhead camera looks down across both sides of the player, so it
// needs the actual frustum instead of the street's forward streaming cone.
export function selectOverlook(world:World,pages:ReadonlyMap<number,Loaded>,camera:PerspectiveCamera,
  focus:Vector3,parked:readonly [number,number],quality:number,flying=false){
  const keep=new Set<number>(),required=new Set<number>(),queue:Request[]=[]
  const detail=[130,168,194][quality]
  const {x,z}=camera.position
  // Keep the entry view unchanged. Above it, even the central block
  // recedes, moving through the same detail bands as distant streets.
  const rise=Math.max(0,camera.position.y-focus.y-entryAltitude)
  const reach=camera.far*Math.max(1,camera.aspect)
  // Until the top of the view tilts below the horizon, use the street's
  // streaming radius for required pages. The wider frustum still prefetches.
  const street=[315,475,640][quality]
  const belowHorizon=Math.asin(MathUtils.clamp(camera.matrixWorld.elements[9],-1,1))-camera.fov*Math.PI/360
  const range=flying?MathUtils.lerp(street,reach,MathUtils.clamp((belowHorizon-.12)/.38,0,1)):reach
  overlookFrustum.setFromProjectionMatrix(overlookProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(let i=Math.floor((x-reach)/size);i<=Math.floor((x+reach)/size);i++)
    for(let j=Math.floor((z-reach)/size);j<=Math.floor((z+reach)/size);j++){
      const k=key(i,j),prev=pages.get(k)
      const border=prev?hold*1.5:hold,px=i*size,pz=j*size
      const ground=world.height(px+size/2,pz+size/2)
      overlookBox.min.set(px-border,ground-50,pz-border)
      overlookBox.max.set(px+size+border,ground+175,pz+size+border)
      const parkedNearby=!!prev&&rectDistance(...parked,i,j)<210
      const visible=overlookFrustum.intersectsBox(overlookBox)
      if(!visible&&!parkedNearby)continue
      keep.add(k)
      if(!visible)continue
      // Pages intersecting the actual view must be ready before the camera
      // commits. The wider ring is prefetched for the next pan or zoom.
      overlookBox.min.x=px;overlookBox.min.z=pz
      overlookBox.max.x=px+size;overlookBox.max.z=pz+size
      const inFrame=overlookFrustum.intersectsBox(overlookBox)
      const needed=inFrame&&(range===reach||rectDistance(x,z,i,j)<range)
      if(needed)required.add(k)
      const d=Math.hypot(px+size/2-focus.x,pz+size/2-focus.z,rise)
      const lod=lodAt(d,detail,prev?.lod)
      // Keep full street detail around the paused player until play resumes.
      if(parkedNearby&&prev.lod<lod)continue
      if(!prev||prev.lod!==lod||prev.architecture>lod)
        queue.push({i,j,lod,architecture:lod,priority:d+(needed&&!prev?0:camera.far)})
    }
  return {keep,required,queue,ahead:[]}
}

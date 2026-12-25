import {terrainStep,terrainY} from './lawnField.ts'
import type {City,Elevation,Point} from './types.ts'

// Both DniproHES locks, laid out along their own axis: `s` runs from the
// upper gate downstream, `t` to the right bank (north-west).
export interface LockAxis {
  from:Point
  u:number
  v:number
  /** Terrace levels: quay top between two stations. */
  quays:readonly (readonly [start:number,end:number,top:number])[]
  /** Chamber floors, or the water that stands on them. */
  floors:readonly (readonly [start:number,end:number,level:number])[]
}
const axis=(from:Point,to:Point)=>{
  const len=Math.hypot(to[0]-from[0],to[1]-from[1])
  return {from,u:(to[0]-from[0])/len,v:(to[1]-from[1])/len}
}
const tailwater=14.5,headwater=48.5
// Clear width of both chambers is 18 m.
export const chamberHalf=9
// The four metre terrain grid needs this much masonry over its cut edge.
export const quayHalf=21

// OSM 155381700. One chamber of 290 by 18 m, opened in 1980.
export const newLock:LockAxis={
  ...axis([-1282.2,-1658.3],[-1505.7,-1426.9]),
  quays:[[-2,318,50.7],[318,346,47.2]],
  floors:[[17,352,tailwater]],
}
// Midline of the mapped 1932 lock. Three chambers step down with the rock.
export const oldLock:LockAxis={
  ...axis([-1338.9,-1771.8],[-1577.2,-1518]),
  quays:[[22,215,50.4],[215,258,46.5],[258,296,42],[296,340,36.5],[340,385,30],[385,434,26.5]],
  floors:[[35,163,32.7],[163,296,21.7],[296,440,tailwater]],
}
// Vertical concrete walls carry on from both locks along the lower canal.
// Lines from OSM 154563136 and 154563135, straight on the satellite picture.
// Their levels follow the land behind them and are estimates.
export interface GuideWall extends Pick<LockAxis,'from'|'u'|'v'|'quays'>{
  /** Side of the land, and how far the masonry reaches into it. */
  side:1|-1
  width:number
}
const bankWidth=10,moleWidth=5.2
export const guideWalls:readonly GuideWall[]=[
  {...axis([-1517.34,-1403.51],[-1701.57,-1188.25]),side:-1,width:bankWidth,quays:[[0,45,34],[45,110,29],[110,283.3,25]]},
  {...axis([-1585.33,-1525.53],[-1628.67,-1473.31]),side:1,width:bankWidth,quays:[[0,67.9,26.5]]},
  {...axis([-1628.67,-1473.31],[-1670.6,-1428.2]),side:1,width:bankWidth,quays:[[0,61.6,25]]},
  // Past the island the wall runs on as a mole between the canal and the river.
  {...axis([-1670.6,-1428.2],[-1715.93,-1379.49]),side:1,width:moleWidth,quays:[[0,66.5,19]]},
  {...axis([-1715.93,-1379.49],[-1802.4,-1283.6]),side:1,width:moleWidth,quays:[[0,129.1,19]]},
]
/** Mapped pier outlines that these walls replace. */
export const guidePiers=new Set([154563135,154563136])
export const oldHeads=[30,163,296,429]
export const locks=[newLock,oldLock]

type Axis=Pick<LockAxis,'from'|'u'|'v'>
function along(l:Axis,x:number,z:number):[s:number,t:number]{
  const dx=x-l.from[0],dz=z-l.from[1]
  return [dx*l.u+dz*l.v,dz*l.u-dx*l.v]
}
export function lockPoint(l:Axis,s:number,t:number):Point{
  return [l.from[0]+l.u*s-l.v*t,l.from[1]+l.v*s+l.u*t]
}
const pick=(rows:LockAxis['quays'],s:number)=>{
  for(const [a,b,level] of rows)if(s>=a&&s<b)return level
}

export type LockBox=readonly [s:number,t:number,halfS:number,halfT:number]
// The roadway over the old lock rests on one arch. Two gate towers flank it.
// Service roads over both locks. Their mapped decks rest on the quays.
export const lockBridges=new Set([387694544,154912302])
// Where way 154912302 meets the mainland.
const lowerRoadEnd:Point=[-1501.25,-1395.34]
export const lowerRoad={s:339.85,half:4.7}
export const archStation=199,archHalf=4.4,archTop=50.55
export const oldTowers:readonly LockBox[]=[[186,16.5,4.4,4.4],[186,-16.5,4.4,4.4]]
// Lens-shaped control building beside the lower gate, long axis across the lock.
export const control={s:316.6,t:-25.5,halfS:8.6,halfT:16}
// The lower head is a concrete portal. Ships leave through the opening below it.
export const portal={start:303,end:318,soffit:30}
export const upperGate=18
export const gantries:readonly LockBox[]=[[9,12.2,2,1.7],[9,-12.2,2,1.7]]
export const gateHall:LockBox=[1,33,6.5,9]
const newSolids:readonly LockBox[]=[...gantries,gateHall]

function insideControl(s:number,t:number,r=0){
  const a=(t-control.t)/(control.halfT+r)
  return Math.abs(a)<1&&Math.abs(s-control.s)<(control.halfS+r)*(1-a*a)**.7
}

/** Level of a guide wall under a point, with `pad` metres around it. */
function guideAt(x:number,z:number,pad=0){
  for(const g of guideWalls){
    const [s,t]=along(g,x,z),inland=t*g.side,length=g.quays.at(-1)![1]
    if(s>= -pad&&s<length+pad&&inland>= -pad&&inland<=g.width+pad)return pick(g.quays,Math.max(0,Math.min(length-.01,s)))
  }
}

const west=-1810,east=-1230,north=-1810,south=-1170
const near=(x:number,z:number)=>x>west&&x<east&&z>north&&z<south
const ease=(f:number)=>{const c=Math.max(0,Math.min(1,f));return c*c*(3-2*c)}

function toRing(x:number,z:number,ring:Point[]){
  let inside=false,best=Infinity
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[j],[c,d]=ring[i]
    if(b>z!==d>z&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
    const dx=c-a,dz=d-b,f=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    best=Math.min(best,Math.hypot(x-a-dx*f,z-b-dz*f))
  }
  return inside?-best:best
}

// The survey smooths both locks into one long slope with water painted on
// it. Level the quays, cut the chambers and bring the lower canal down to
// the river, on the same four metre triangles as the drawn terrain.
export function lockGrade(city:City,base:Elevation):Elevation{
  const canal=city.areas.filter(a=>a.type==='water'&&a.p.some(([x,z])=>Math.hypot(x+1522.52,z+1428.9)<1))
  if(!canal.length)return base
  function vertex(x:number,z:number){
    let y=base(x,z)
    const [ns]=along(newLock,x,z)
    if(ns>322&&x>west+40){
      // Rocky banks climb from the canal at about sixty degrees.
      const gap=Math.min(...canal.map(a=>toRing(x,z,a.p)))
      y=gap<=0?tailwater:Math.min(y,tailwater+Math.max(0,gap-3)*1.7)
    }
    for(const l of locks){
      const [s,t]=along(l,x,z),side=Math.abs(t)
      const floor=pick(l.floors,s)
      if(floor!==undefined&&side<=chamberHalf+6)return floor
      const [first]=l.quays[0],[,last]=l.quays.at(-1)!
      if(s<first-8||s>last+3)continue
      // Open water above the upper gate keeps the reservoir level.
      if(s<l.floors[0][0]&&side<=chamberHalf+6){y=Math.min(y,headwater);continue}
      // A terrace step stays inside the higher block, one grid cell back.
      const top=Math.min(...[-5.7,0,5.7].map(d=>pick(l.quays,Math.max(first,Math.min(last-.01,s+d)))!))
      // The control building needs a wide platform. Towards the island the
      // ground falls ten metres, gently enough for the mapped service road.
      const [reach,fade]=l===oldLock?[quayHalf+4,16]:t<0?[34,16]:[quayHalf+3,44]
      const weight=1-ease(Math.max((side-reach)/fade,(first-s)/8))
      y+=(top-y)*weight
    }
    for(const g of guideWalls){
      const [s,t]=along(g,x,z),inland=t*g.side,length=g.quays.at(-1)![1]
      if(s< -4||s>length+4||inland< -5||inland>40)continue
      const top=Math.min(...[-5.7,0,5.7].map(d=>pick(g.quays,Math.max(0,Math.min(length-.01,s+d)))!))
      // The lower road leaves the lock beside the first wall: its bank stays.
      if(Math.hypot(x-lowerRoadEnd[0],z-lowerRoadEnd[1])<6)continue
      const shelf=g===guideWalls[0]&&inland>g.width+4?Math.max(0,18-s)*.8:0
      // The cut edge of the grid stays under the masonry. Behind it the bank
      // climbs or falls to the natural slope.
      if(inland<g.width/2||g.width===moleWidth&&inland<g.width+2)y=tailwater
      else if(g.width===moleWidth)continue
      else y=Math.max(top-Math.max(0,inland-g.width-4)*.6-.3,Math.min(base(x,z),top-.3+Math.max(0,inland-g.width-4)*.6+shelf))
    }
    return y
  }
  const cols=(east-west)/terrainStep,rows=(south-north)/terrainStep
  const x0=Math.floor(west/terrainStep)*terrainStep,z0=Math.floor(north/terrainStep)*terrainStep
  const saved=new Float32Array((cols+3)*(rows+3)).fill(NaN)
  const touched=(x:number,z:number)=>{
    const [s,t]=along(newLock,x,z),[a,b]=along(oldLock,x,z)
    return s>-14&&t> -56&&t<76||a>10&&a<442&&Math.abs(b)<46||s>318||guideAt(x,z,44)!==undefined
  }
  return (x,z)=>{
    if(!near(x,z)||!touched(x,z))return base(x,z)
    const at=(k:number)=>{
      if(saved[k]!==saved[k])saved[k]=vertex(x0+k%(cols+3)*terrainStep,z0+Math.floor(k/(cols+3))*terrainStep)
      return saved[k]
    }
    return terrainY(x-x0,z-z0,cols+2,at)
  }
}

/** Walkable masonry: quays, the arch bridge, the portal. */
export function lockFloor(x:number,z:number):number|undefined{
  if(!near(x,z))return
  for(const l of locks){
    const [s,t]=along(l,x,z),side=Math.abs(t)
    if(side>quayHalf)continue
    if(l===oldLock&&Math.abs(s-archStation)<=archHalf)return archTop
    const top=pick(l.quays,s)
    if(top===undefined)continue
    if(side>=chamberHalf||l===newLock&&s>=portal.start&&s<=portal.end)return top+.1
  }
  const guide=guideAt(x,z)
  if(guide!==undefined)return guide+.1
}

const hits=([s,t,a,b]:LockBox,u:number,v:number,r:number)=>Math.abs(u-s)<a+r&&Math.abs(v-t)<b+r

/** Railings along the drop, terrace steps and the buildings on the quays. */
export function lockBlocked(x:number,z:number,r:number):boolean{
  if(!near(x,z))return false
  for(const l of locks){
    const [s,t]=along(l,x,z),side=Math.abs(t)
    if(l===newLock){
      if(insideControl(s,t,r)||newSolids.some(b=>hits(b,s,t,r)))return true
      if(s>=portal.start-r&&s<=portal.end+r&&side<quayHalf)
        // Only the ends of the portal face the drop.
        if(side<chamberHalf+.3+r)return s<portal.start+.3+r||s>portal.end-.3-r
      if(Math.abs(s-lowerRoad.s)<=lowerRoad.half-r&&side<chamberHalf+.3+r)return false
    }else{
      if(oldTowers.some(b=>hits(b,s,t,r)))return true
      if(Math.abs(s-archStation)<=archHalf+r&&side<chamberHalf+.3+r)
        return Math.abs(s-archStation)>archHalf-.3-r
    }
    const [first]=l.quays[0],[,last]=l.quays.at(-1)!
    if(s>first&&s<last&&side<chamberHalf+.3+r)return true
    if(side<quayHalf+r)for(const [,end] of l.quays)if(Math.abs(s-end)<.25+r)return true
  }
  for(const g of guideWalls){
    const [s,t]=along(g,x,z),inland=t*g.side,length=g.quays.at(-1)![1]
    if(s< -r||s>length+r||inland< -r||inland>g.width+r)continue
    if(inland<.55+r||g.width===moleWidth&&inland>g.width-.55-r)return true
    if(g.quays.some(([,end],i)=>(i<g.quays.length-1||g===guideWalls[0]||g===guideWalls.at(-1))&&Math.abs(s-end)<.25+r))return true
  }
  return false
}

/** No street trees, grass or lots on the locks. */
export function lockClear(x:number,z:number){
  if(!near(x,z))return false
  return guideAt(x,z,3)!==undefined||locks.some(l=>{
    const [s,t]=along(l,x,z)
    return s>l.quays[0][0]-4&&s<l.quays.at(-1)![1]+3&&Math.abs(t)<quayHalf+2||
      l===newLock&&(insideControl(s,t,14)||hits(gateHall,s,t,3))
  })
}

/** Viaduct supports may not stand in a chamber or in the shipping canal. */
export function lockChannel(x:number,z:number,r:number){
  const [s,t]=along(oldLock,x,z),[a,b]=along(newLock,x,z)
  return s>0&&Math.abs(t)<chamberHalf+r||a>300&&b> -chamberHalf-r&&b<24+r
}

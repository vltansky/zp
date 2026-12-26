import {hospitalWalk,hospitalWalkCell} from './kioskPlans.ts'
import {towerBands} from './sobornyiYard.ts'
import {blockBands} from './blockSidewalk.ts'
import {kerbGap} from './stopPlan.ts'
import {onShopPlot,shopPlots} from './shopPaving.ts'
import {vergeStones} from './vergeStones.ts'
import {apron,pad} from './platforms.ts'
import {inCrossing} from './crossings.ts'
import {forecourt} from './culturePlan.ts'
import {frontCourt} from './civicPlan.ts'
import {square} from './islandCourt.ts'
import {paved} from './groundGrid.ts'
import {stopWalks} from './stopWalks.ts'
import {pavement,walkWidth,onPaving} from './pavement.ts'
import {size,distance,inArea,inside as inPolygon,isDrive,nearest,type Cell,type World} from './geography.ts'
import {lowCover} from './lowCover.ts'
import {yardEdges,type Strip} from './yardWalk.ts'

export function streetLimits(c:Cell,w:World,shops=shopPlots(w,c)){
  const exits=stopWalks(w,c)
  const courtyard=c.i===1&&c.j===-2
  const hospital=hospitalWalkCell(c)
  const onWalk=(x:number,z:number)=>hospital&&inPolygon(x,z,hospitalWalk)||c.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<1.41)
    ||courtyard&&inPolygon(x,z,square)||onPaving(exits,x,z)||onShopPlot(shops,x,z)
  const onPlatform=(x:number,z:number)=>c.covers.some(d=>{
    if(!d.portal&&d.kind!=='bus_stop'&&d.kind!=='shelter')return false
    const {width,depth}=apron(d),a=d.angle??0,u=x-d.p[0][0],v=z-d.p[0][1]
    if(d.kind==='bus_stop'&&u*u+v*v<3.25**2)return true
    const across=v*Math.cos(a)-u*Math.sin(a)
    const along=Math.abs(u*Math.cos(a)+v*Math.sin(a))
    if(along>=width/2+pad.end+.15||across<= -depth/2-pad.back-.15)return false
    if(across<depth/2+pad.front+.15)return true
    return across<8.15&&along<width*.48+.15&&across<kerbGap(w,d,depth)+.15
  })
  // Test the same three discs as the parked car collider, including
  // the clearance for a pedestrian walking along a shop approach.
  const blocksShop=(x:number,z:number,dx:number,dz:number)=>shops.some(({link})=>link&&
    [-1.37,0,1.37].some(k=>{
      const u=x+dx*k,v=z+dz*k
      return distance([u,v],nearest(u,v,link.from,link.to))<.92+.32+.05
    }))
  return {onWalk,onPlatform,blocksShop,exits,shops}
}

const strips=new WeakMap<Cell,Strip[]>()
function clipped(w:World,c:Cell){
  const cached=strips.get(c)
  if(cached)return cached
  const plan=pavement(w,c),{onWalk,onPlatform}=streetLimits(c,w)
  // A candidate can straddle the page boundary. Every page must sample
  // the same exclusions before assigning each stone to its midpoint.
  const exclude=(page:Cell)=>{
    const {onPlatform,exits,shops}=streetLimits(page,w),{walks,margins}=pavement(w,page)
    return (x:number,z:number)=>onPlatform(x,z)||onPaving(exits,x,z)||onShopPlot(shops,x,z)||paved(x,z)||
      frontCourt(x,z)||forecourt(x,z)||onPaving(walks,x,z)||onPaving(margins,x,z)||
      page.crossings.some(cross=>inCrossing(cross,x,z,1.6))
  }
  const local=exclude(c)
  const result=yardEdges(w,c,(x,z)=>{
    const owner=w.near(x,z)
    return (owner===c?local:exclude(owner))(x,z)
  })
  const inside=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  // The low edge belongs to the planted side of the avenue. Leave breaks
  // for platform access, side streets, crosswalks and authored forecourts.
  for(const {a,b,road} of plan.verges){
    // Retain one tile owner for the entire strip, even after subdivision.
    if(!inside((a[0]+b[0])/2,(a[1]+b[1])/2))continue
    const stones=vergeStones(a,b,(x,z)=>{
      if(onWalk(x,z)||onPlatform(x,z)||paved(x,z)||frontCourt(x,z)||forecourt(x,z))return true
      if(c.crossings.some(cross=>inCrossing(cross,x,z,1.6)))return true
      if(c.edges.some(e=>e.r!==road&&!e.r.bridge&&distance(nearest(x,z,e.a,e.b),[x,z])<
        (isDrive(e.r)?e.r.w/2+.74:walkWidth(e.r,false)/2+.24)))return true
      return c.areas.some(o=>['parking','pedestrian','water'].includes(o.type)&&inArea(x,z,o))
    })
    if(stones.length)result.push({yaw:-Math.atan2(b[1]-a[1],b[0]-a[0]),stones})
  }
  // Paths and setbacks are immutable for the lifetime of a world. Both
  // visible levels must cut the same gaps when the player crosses a seam.
  strips.set(c,result)
  return result
}

export function streetPlan(w:World,c:Cell,lod:number){
  const {walks,margins}=pavement(w,c)
  const cover=()=>{
    const {onWalk,onPlatform}=streetLimits(c,w)
    return lowCover(w,c,(x,z)=>onWalk(x,z)||onPlatform(x,z))
  }
  // GroundGrid paints these independently of pavement(). Include them in
  // the stem placement mask without modifying the shared terrain plan.
  const block=c.roads.flatMap(blockBands).concat(c.roads.flatMap(towerBands))
  // The terrain worker already computed these aprons for the ground mask.
  // Even an empty result avoids a second neighbourhood scan during rendering.
  return {shops:shopPlots(w,c),walks:block.length?walks.concat(block):walks,margins,strips:lod<2?clipped(w,c):[],low:lod<2&&c.low?cover():[]}
}

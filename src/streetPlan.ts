import {vergeStones} from './vergeStones.ts'
import {apron,platform} from './platforms.ts'
import {inCrossing} from './crossings.ts'
import {forecourt} from './culturePlan.ts'
import {frontCourt} from './civicPlan.ts'
import {square} from './islandCourt.ts'
import {paved} from './groundGrid.ts'
import {pavement,walkWidth} from './pavement.ts'
import {size,distance,inArea,inside as inPolygon,isDrive,nearest,type Cell,type World} from './geography.ts'
import type {Point} from './types.ts'

export function streetLimits(c:Cell){
  const courtyard=c.i===1&&c.j===-2
  const onWalk=(x:number,z:number)=>c.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<1.41)
    ||courtyard&&inPolygon(x,z,square)
  const onPlatform=(x:number,z:number)=>c.covers.some(d=>{
    if(!d.portal&&!platform(d.id))return d.kind==='bus_stop'&&distance(d.p[0],[x,z])<3.25
    const {width,depth}=apron(d),a=d.angle??0,u=x-d.p[0][0],v=z-d.p[0][1]
    return Math.abs(u*Math.cos(a)+v*Math.sin(a))<width/2&&Math.abs(v*Math.cos(a)-u*Math.sin(a))<depth/2
  })
  return {onWalk,onPlatform}
}

type Strip={yaw:number;stones:[Point,Point][]}
const strips=new WeakMap<Cell,Strip[]>()
function clipped(w:World,c:Cell){
  const cached=strips.get(c)
  if(cached)return cached
  const plan=pavement(w,c),{onWalk,onPlatform}=streetLimits(c)
  const result:Strip[]=[]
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
  return {walks,margins,strips:lod<2?clipped(w,c):[]}
}

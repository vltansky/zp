import {playHeight,type PlayProbe} from './playClimb.ts'
import {liftGates} from './liftGates.ts'
import {fridgeBlocked} from './fridgePlan.ts'
import {latticeStop} from './platforms.ts'
import {pavilionWalls,stopFixtures} from './stopFixtures.ts'
import {halfWidth} from './barrierStyle.ts'
import {fuelFixtureBlocked,type FuelCanopy} from './fuelForecourtPlan.ts'
import type {BoothLook} from './kiosk.ts'
import type {KioskType} from './kioskTypes.ts'
import type {Point,StopFeatures} from './types.ts'

export type PlayUnit={
  kind:'rocket'|'tyres'|'bridge'|'tower'|'swing'|'sandpit'|'roundabout'|'seesaw'|'slide'|'steps'|'platform'|'ladder'|
    'pole'|'bench'|'bar'|'monkey'|'horizontal'|'rope'|'house'
  x:number;z:number;angle:number;length:number;width:number;ref?:string
}

export interface MapDetail {
  fuel?:FuelCanopy
  court?:{point:Point,angle:number,length:number,width:number}
  play?:PlayUnit[]
  pavilion?:boolean
  estimated?:boolean
  id:string
  kind:string
  p:Point[]
  name?:string
  stop?:StopFeatures
  insetSign?:boolean
  portal?:{length:number,depth:number}
  shelterFrame?:{panel:number,rail:number,centrePost?:boolean,stripe?:boolean}
  shelterRoof?:{length:number,depth:number}
  sport?:string
  surface?:string
  angle?:number
  area?:number
  /** Measured sides of a booth. Without them they follow from the area. */
  size?:{width:number,depth:number}
  /** A booth read from a photograph: its trade and what differs from that kind. */
  booth?:{trade:KioskType,look:Partial<BoothLook>}
  fenceType?:string
  material?:string
  height?:number
  plinth?:number
}

export function kioskSize(r:MapDetail){
  if(r.size)return r.size
  const area=r.area??8,width=Math.sqrt(area*1.38)
  return {width,depth:area/width}
}

export function frame(r:MapDetail){
  const [x,z]=r.p[0],a=r.angle??0,c=Math.cos(a),s=Math.sin(a)
  return (u:number,v:number):Point=>[x+u*c-v*s,z+u*s+v*c]
}

export const shelterPostWidth=.092
export function shelterPostOffsets({length,depth}:NonNullable<MapDetail['shelterRoof']>){
  return [length/2-.22,depth/2-.22] as const
}

export const benchBounds={halfWidth:1.7,halfDepth:.25,centre:-.39}

// Post offsets also drive the visible frames. Keep the goal mouth open
// and collide with the uprights even after the owning tile unloads.
export function courtPosts(half:number,width:number,basketball:boolean){
  const span=basketball?0:Math.min(3.66,width*.4)/2
  return {end:half-.07,post:half-.07-(basketball?0:.84),span}
}

export function detailBlocked(r:MapDetail,x:number,z:number,radius:number,play?:PlayProbe){
  if(r.court){
    const {point,angle,length,width}=r.court,c=Math.cos(angle),s=Math.sin(angle)
    const dx=x-point[0],dz=z-point[1],basketball=r.sport==='basketball'
    const {post,span}=courtPosts(length/2,width,basketball)
    return Math.hypot(Math.abs(dx*c+dz*s)-post,Math.abs(dz*c-dx*s)-span)<radius+(basketball?.052:.035)
  }
  if(r.kind==='fridge')return fridgeBlocked(r,x,z,radius)
  if(r.fuel)return fuelFixtureBlocked(r.fuel,x,z,radius)
  const lift=r.kind==='gate'?liftGates.get(r.id):undefined
  if(lift){
    const [px,pz]=frame(r)(lift.post,0)
    return Math.hypot(x-px,z-pz)<radius+.21
  }
  const [a,b]=r.p[0]
  if(r.shelterRoof){
    const [u,v]=shelterPostOffsets(r.shelterRoof)
    const angle=r.angle??0,c=Math.cos(angle),s=Math.sin(angle),dx=x-a,dz=z-b
    return Math.hypot(Math.abs(dx*c+dz*s)-u,Math.abs(dz*c-dx*s)-v)<radius+shelterPostWidth*Math.SQRT1_2
  }
  if(r.play)return r.play.some(p=>{
    const dx=x-p.x,dz=z-p.z,c=Math.cos(p.angle),s=Math.sin(p.angle)
    if(p.kind==='roundabout'||p.kind==='rocket')return Math.hypot(dx,dz)<p.width*.5+radius
    const u=Math.abs(dx*c+dz*s),v=Math.abs(dz*c-dx*s)
    if(p.kind==='rope')return Math.hypot(Math.abs(u-4.3),v)<.73+radius
    if(p.kind==='swing'&&u<p.length*.5-.4)return v<radius+.15
    if(Math.hypot(Math.max(0,u-p.length*.5),Math.max(0,v-p.width*.5))>=radius)return false
    if(!play)return true
    const h=playHeight(p,dx*c+dz*s,dz*c-dx*s,r.id)
    return !h||!play.accepts(h,u<=p.length/2&&v<=p.width/2)
  })
  if(r.kind==='kiosk'||r.portal){
    const {width,depth}=r.portal?{width:r.portal.length,depth:r.portal.depth}:kioskSize(r)
    const angle=r.angle??0,c=Math.cos(angle),s=Math.sin(angle)
    const u=Math.max(0,Math.abs((x-a)*c+(z-b)*s)-width/2)
    const v=Math.max(0,Math.abs((z-b)*c-(x-a)*s)-depth/2)
    return u*u+v*v<radius*radius
  }
  if(r.kind==='bus_stop'||r.kind==='shelter'){
    const at=frame(r)
    for(const {u,v,radius:width} of pavilionWalls(r)){
      const [px,pz]=at(u,v)
      if(Math.hypot(x-px,z-pz)<radius+width)return true
    }
  }
  if(r.kind==='bus_stop'){
    const at=frame(r)
    for(const {u,v,radius:width} of stopFixtures(r)){
      const [px,pz]=at(u,v)
      if(Math.hypot(x-px,z-pz)<radius+width)return true
    }
    if(!r.stop?.bench||latticeStop(r.id))return false
  }
  if(r.kind==='shelter'||r.kind==='bus_stop'){
    const point=frame(r)
    if(r.kind==='shelter')for(const u of [-1.93,1.93]){
      const [px,pz]=point(u,-.59)
      if(Math.hypot(x-px,z-pz)<radius+.08)return true
    }
    const angle=r.angle??0,c=Math.cos(angle),s=Math.sin(angle)
    return Math.abs((x-a)*c+(z-b)*s)<benchBounds.halfWidth+radius&&
      Math.abs((z-b)*c-(x-a)*s-benchBounds.centre)<radius+benchBounds.halfDepth
  }
  if(r.kind!=='fence'&&r.kind!=='wall')return false
  const dx=r.p[1][0]-a,dz=r.p[1][1]-b
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
  return (x-a-t*dx)**2+(z-b-t*dz)**2<(radius+halfWidth(r))**2
}

// A long way belongs to multiple streaming pages. Short spans give each
// piece one drawing owner, even when its collision extends into another tile.
export function* spans(r:MapDetail):Generator<MapDetail>{
  if(r.kind!=='fence'&&r.kind!=='wall'){yield r;return}
  // The straight compound boundary cuts through the Elektrychna-1
  // shelter. Recess the fence behind the pad without opening the yard.
  if(r.id==='osm/w1552050165#0'&&r.p[5]?.[0]===6483.72&&r.p[6]?.[0]===6318.89)
    r={...r,p:[...r.p.slice(0,6),[6344.73,-1756.82],[6345.00,-1754.84],[6338.88,-1751.92],[6337.51,-1753.37],...r.p.slice(6)]}
  for(let i=1;i<r.p.length;i++){
    const [x,z]=r.p[i-1],dx=r.p[i][0]-x,dz=r.p[i][1]-z
    const n=Math.ceil(Math.hypot(dx,dz)/24)
    for(let j=0;j<n;j++)yield {...r,p:[[x+dx*j/n,z+dz*j/n],[x+dx*(j+1)/n,z+dz*(j+1)/n]]}
  }
}

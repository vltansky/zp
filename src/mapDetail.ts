import {stopFixtures} from './stopFixtures.ts'
import {halfWidth} from './barrierStyle.ts'
import type {Point,StopFeatures} from './types.ts'

export interface MapDetail {
  id:string
  kind:string
  p:Point[]
  name?:string
  stop?:StopFeatures
  portal?:{length:number,depth:number}
  sport?:string
  surface?:string
  angle?:number
  area?:number
  fenceType?:string
  material?:string
  height?:number
}

export function kioskSize(r:MapDetail){
  const area=r.area??8,width=Math.sqrt(area*1.38)
  return {width,depth:area/width}
}

export function frame(r:MapDetail){
  const [x,z]=r.p[0],a=r.angle??0,c=Math.cos(a),s=Math.sin(a)
  return (u:number,v:number):Point=>[x+u*c-v*s,z+u*s+v*c]
}

export const benchBounds={halfWidth:1.7,halfDepth:.25,centre:-.39}

export function detailBlocked(r:MapDetail,x:number,z:number,radius:number){
  const [a,b]=r.p[0]
  if(r.kind==='kiosk'||r.portal){
    const {width,depth}=r.portal?{width:r.portal.length,depth:r.portal.depth}:kioskSize(r)
    const angle=r.angle??0,c=Math.cos(angle),s=Math.sin(angle)
    const u=Math.max(0,Math.abs((x-a)*c+(z-b)*s)-width/2)
    const v=Math.max(0,Math.abs((z-b)*c-(x-a)*s)-depth/2)
    return u*u+v*v<radius*radius
  }
  if(r.kind==='bus_stop'){
    const at=frame(r)
    for(const {u,v,radius:width} of stopFixtures(r)){
      const [px,pz]=at(u,v)
      if(Math.hypot(x-px,z-pz)<radius+width)return true
    }
    if(!r.stop?.bench)return false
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
  for(let i=1;i<r.p.length;i++){
    const [x,z]=r.p[i-1],dx=r.p[i][0]-x,dz=r.p[i][1]-z
    const n=Math.ceil(Math.hypot(dx,dz)/24)
    for(let j=0;j<n;j++)yield {...r,p:[[x+dx*j/n,z+dz*j/n],[x+dx*(j+1)/n,z+dz*(j+1)/n]]}
  }
}

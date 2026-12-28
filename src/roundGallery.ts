import type {Point} from './types.ts'

export const roundHouseId=1180255541
export const galleryDepth=3
// Both vertices must lie on the inner arc. A midpoint also catches
// the two short end walls and cuts a second recess across the return.
const inner=([x,z]:Point)=>Math.hypot(x-63,z+937.5)<70.3
export const galleryEdge=(a:Point,b:Point)=>inner(a)&&inner(b)
export const galleryBays=(width:number)=>Math.max(2,Math.round(width/3.4))

type Span={x:number;z:number;u:number;v:number;w:number;door?:number;first:boolean;last:boolean}
const plans=new WeakMap<Point[],Span[]>()

function spans(p:Point[]){
  const saved=plans.get(p)
  if(saved)return saved
  const list:Span[]=[]
  // OSM runs opposite to the clockwise shell. Project depth into the
  // building here, while Face draws the same recess at negative depth.
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length]
    if(!galleryEdge(a,b))continue
    const [x,z]=a,w=Math.hypot(b[0]-x,b[1]-z)
    list.push({x,z,u:(b[0]-x)/w,v:(b[1]-z)/w,w,first:!inner(p[(i+p.length-1)%p.length]),last:!inner(p[(i+2)%p.length])})
  }
  // MyZP gives the count only. Snap equal arc-length stations to
  // bay centres so uneven OSM segmentation cannot pair adjacent doors.
  const spacing=list.reduce((sum,s)=>sum+s.w,0)/14
  let next=spacing/2
  for(const s of list){
    if(next<s.w){
      const pitch=s.w/galleryBays(s.w)
      s.door=(Math.floor(next/pitch)+.5)*pitch
      next+=spacing
    }
    next-=s.w
  }
  plans.set(p,list)
  return list
}

export function galleryDoor(p:Point[],a:Point){
  return spans(p).find(s=>s.x===a[0]&&s.z===a[1])?.door
}

export function inGallery(p:Point[],x:number,z:number,r:number){
  const radial=Math.hypot(x-63,z+937.5)
  if(radial<63-r||radial>69)return false
  let clear=false
  for(const s of spans(p)){
    const dx=x-s.x,dz=z-s.z,a=dx*s.u+dz*s.v
    if(a< -1-r||a>s.w+1+r)continue
    const d=dz*s.u-dx*s.v
    if(d< -r-.2||d>galleryDepth-r)continue
    if(s.door!==undefined&&Math.abs(a-s.door)<.74+r&&d>2.64-r)return false
    // At each mouth the player disc crosses the end plane before its centre.
    // The depth and pier checks still guard the solid sides.
    if(a>=(s.first?-r-.15:-.25)&&a<=s.w+(s.last?r+.15:.25))clear=true
    const pitch=s.w/galleryBays(s.w)
    const nearest=Math.max(0,Math.min(s.w,Math.round(a/pitch)*pitch))
    const centre=nearest===0&&s.first?.45:nearest===s.w&&s.last?s.w-.45:nearest
    if(Math.abs(a-centre)<.5+r&&d<.96+r)return false
  }
  return clear
}

export const slabRise=.07,stepRise=.09,stepDepth=1.72,stepWidth=2.18
export function galleryRise(p:Point[],x:number,z:number){
  const radial=Math.hypot(x-63,z+937.5)
  if(radial<63||radial>69)return 0
  for(const s of spans(p)){
    const dx=x-s.x,dz=z-s.z,a=dx*s.u+dz*s.v
    if(a<(s.first?0:-.23)||a>s.w+(s.last?0:.23))continue
    const d=dz*s.u-dx*s.v
    if(d<-.12||d>galleryDepth)continue
    return slabRise+(s.door!==undefined&&Math.abs(a-s.door)<stepWidth/2&&d>=stepDepth?stepRise:0)
  }
  return 0
}

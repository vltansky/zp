import type {Edge} from './geography.ts'
import type {Item,Point} from './types.ts'

export interface Crossing {
  id?:number
  center:Point
  dx:number
  dz:number
  half:number
  skew:number
  paint:'none'|'zebra'|'dashes'
  oneway:boolean
  signs:boolean
}

// A shallow diagonal needs stronger evidence than a nearby walk. Use one
// continuous mapped crossing spanning both kerbs, or a single footway
// reaching the opposite carriageway of the same street across the median.
function diagonal(center:Point,edge:Edge,edges:Edge[],dx:number,dz:number){
  // A slip road may already share paint with its merging carriageway.
  if(edge.r.type.endsWith('_link'))return 0
  const half=edge.r.w/2
  let way:number|undefined,left:number|undefined,right:number|undefined
  let leftKerb=0,rightKerb=0
  for(const e of edges){
    if(e.r.type!=='footway'||e.r.footway==='sidewalk'||e.r.bridge||!e.len)continue
    const ux=(e.b[0]-e.a[0])/e.len,uz=(e.b[1]-e.a[1])/e.len
    const across=uz*dx-ux*dz
    if(Math.abs(across)<.65)continue
    const x=center[0]-e.a[0],z=center[1]-e.a[1]
    const t=Math.max(0,Math.min(e.len,x*ux+z*uz))
    if(Math.hypot(x-t*ux,z-t*uz)>.15)continue
    const slope=(ux*dx+uz*dz)/across
    const a=x*dz-z*dx,b=a+e.len*across
    if(e.r.footway!=='crossing'){
      if(!edge.r.oneway||!edge.r.name||Math.abs(across)<.8||Math.min(a,b)>-2*half)continue
      if(!edges.some(o=>{
        if(!o.r.oneway||o.r.name!==edge.r.name||o.r.bridge||o.r===edge.r)return false
        if(((o.b[0]-o.a[0])*dx+(o.b[1]-o.a[1])*dz)/o.len>-.96)return false
        // Require a road vertex on this segment, not a projected extension.
        return [o.a,o.b].some(p=>{
          const u=p[0]-center[0],v=p[1]-center[1],side=v*dx-u*dz
          return side< -half-o.r.w/2&&side>=Math.min(a,b)&&Math.abs(u*dx+v*dz-side*slope)<.15
        })
      }))continue
    }
    if(way!==undefined&&way!==e.r.id)return 0
    way=e.r.id
    const offset=-x*dx-z*dz-a*slope
    if(Math.min(a,b)<=-half){
      if(left!==undefined)return 0
      left=slope
      leftKerb=offset-half*slope
    }
    if(Math.max(a,b)>=half||!e.r.footway){
      if(right!==undefined)return 0
      right=slope
      rightKerb=offset+half*slope
    }
  }
  if(left===undefined||right===undefined||Math.abs(left-right)*half>1)return 0
  // Compare against the mapped kerb intersections. The walk can miss
  // the projected road centre by up to .15 m even when the slopes agree.
  const skew=(left+right)/2
  if(Math.abs(leftKerb+half*skew)>.5||Math.abs(rightKerb-half*skew)>.5)return 0
  return skew
}

export function crossing(node:Item,center:Point,edge:Edge,edges:Edge[]):Crossing {
  const dx=(edge.b[0]-edge.a[0])/edge.len,dz=(edge.b[1]-edge.a[1])/edge.len
  const {markings,crossing:kind}=node
  const known=!!markings||kind==='marked'||kind==='uncontrolled'||kind==='zebra'
  const bare=markings==='no'||kind==='unmarked'||(!known&&!kind&&edge.r.type==='service')
  const paint=bare?'none':markings==='dashes'?'dashes':'zebra'
  // Only borrow an alignment from a path touching the node. Parallel sidewalks
  // and distant paths must not stretch paint into the next intersection.
  let skew=0,nearest=.75,oblique=false
  for(const e of edges){
    if(e.r.type!=='footway'&&e.r.type!=='cycleway'&&e.r.type!=='path')continue
    const ux=(e.b[0]-e.a[0])/e.len,uz=(e.b[1]-e.a[1])/e.len
    const along=ux*dx+uz*dz,across=uz*dx-ux*dz
    if(Math.abs(across)<.65)continue
    const rx=node.p[0]-e.a[0],rz=node.p[1]-e.a[1]
    const t=Math.max(0,Math.min(e.len,rx*ux+rz*uz))
    const d=Math.hypot(rx-t*ux,rz-t*uz)
    if(Math.abs(across)<.83){
      if(d<.3&&e.r.type==='footway')oblique=true
      continue
    }
    if(d<nearest){nearest=d;skew=along/across}
  }
  if(oblique&&nearest===.75&&paint==='zebra'&&Math.hypot(node.p[0]-center[0],node.p[1]-center[1])<.15)
    skew=diagonal(center,edge,edges,dx,dz)
  return {id:node.node,center,dx,dz,half:edge.r.w/2,paint,skew,oneway:!!edge.r.oneway,
    signs:known&&paint==='zebra'&&kind!=='traffic_signals'&&node.signals!=='yes'&&edge.r.w>=5.4}
}

export function inCrossing(c:Crossing,x:number,z:number,pad:number){
  const u=x-c.center[0],v=z-c.center[1],side=v*c.dx-u*c.dz
  return Math.abs(side)<=c.half+1.5&&Math.abs(u*c.dx+v*c.dz-side*c.skew)<1.65+pad
}

export function paintCrossing(g:CanvasRenderingContext2D,c:Crossing) {
  if(c.paint==='none')return
  g.save()
  g.translate(...c.center)
  g.rotate(Math.atan2(c.dz,c.dx))
  const count=Math.max(2,Math.round((2*c.half-.3)/.98))
  const spacing=(2*c.half-.22)/count
  // Restore asphalt beneath the walking corridor so lane dividers stop
  // at the first stripe. Shear the clearance with the mapped footpath.
  g.save();g.transform(1,0,c.skew,1,0,0)
  g.fillStyle='#00ee00';g.fillRect(-1.94,-c.half+.11,3.88,2*c.half-.22);g.restore()
  g.fillStyle='#e7ffe7'
  for(let i=0;i<count;i++){
    const v=(i-(count-1)/2)*spacing,u=v*c.skew
    if(c.paint==='dashes'){
      for(const side of [-1,1])g.fillRect(u+side*1.55-.15,v-.26,.3,.52)
    }else g.fillRect(u-1.65,v-.24,3.3,.48)
  }
  g.restore()
}

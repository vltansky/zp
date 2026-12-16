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

export function crossing(node:Item,center:Point,edge:Edge,edges:Edge[]):Crossing {
  const dx=(edge.b[0]-edge.a[0])/edge.len,dz=(edge.b[1]-edge.a[1])/edge.len
  const {markings,crossing:kind}=node
  const known=!!markings||kind==='marked'||kind==='uncontrolled'||kind==='zebra'
  const bare=markings==='no'||kind==='unmarked'||(!known&&!kind&&edge.r.type==='service')
  const paint=bare?'none':markings==='dashes'?'dashes':'zebra'
  // Only borrow an alignment from a path touching the node. Parallel sidewalks
  // and distant paths must not stretch paint into the next intersection.
  let skew=0,nearest=.75
  for(const e of edges){
    if(e.r.type!=='footway'&&e.r.type!=='cycleway'&&e.r.type!=='path')continue
    const ux=(e.b[0]-e.a[0])/e.len,uz=(e.b[1]-e.a[1])/e.len
    const along=ux*dx+uz*dz,across=uz*dx-ux*dz
    if(Math.abs(across)<.83)continue
    const rx=node.p[0]-e.a[0],rz=node.p[1]-e.a[1]
    const t=Math.max(0,Math.min(e.len,rx*ux+rz*uz))
    const d=Math.hypot(rx-t*ux,rz-t*uz)
    if(d<nearest){nearest=d;skew=along/across}
  }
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

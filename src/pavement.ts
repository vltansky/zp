import {distance,inArea,isDrive,isRail,kerbless,nearest,size,type Cell,type Edge,type World} from './geography.ts'
import {closeRoads} from './paths.ts'
import {looseRoad,pavementInk} from './roadFinish.ts'
import {pavedFronts,walls} from './storefronts.ts'
import type {Point,Road} from './types.ts'

export function walkWidth(r:Road,avenue:boolean){
  if(r.widthTagged||r.bridge)return r.w
  // Landward fan visible on the Tbiliska aerial. The deck has its own mesh.
  if(r.id===57035327)return Math.max(r.w,6.4)
  if(!r.footway)return r.w
  if(r.footway==='crossing')return Math.max(r.w,2.7)
  // The city plan places a wider, continuous footway along the #171 block.
  // Keep its road-facing boundary straight across gaps between shop units.
  return Math.max(r.w,avenue?(r.id===163458171?5.3:3.72):2.16)
}

function parallel(e:Edge,o:Edge,p:Point,untagged=false){
  const dx=(e.b[0]-e.a[0])/e.len,dz=(e.b[1]-e.a[1])/e.len
  const agreement=Math.abs((o.b[0]-o.a[0])*dx+(o.b[1]-o.a[1])*dz)/o.len
  if(agreement<(untagged?.98:.91))return
  // A plain footway can also be a driveway spur. Restrict the inference
  // to the overlapping run, without projecting ends across intersections.
  if(untagged){
    const along=(p[0]-o.a[0])*(o.b[0]-o.a[0])+(p[1]-o.a[1])*(o.b[1]-o.a[1])
    if(along<0||along>o.len*o.len)return
  }
  const q=nearest(...p,o.a,o.b)
  const u=q[0]-p[0],v=q[1]-p[1]
  // Do not project a short path beyond the corner into another street.
  if(Math.abs(dx*u+dz*v)>Math.max(2.2,.44*Math.hypot(u,v)))return
  return dx*v-dz*u
}

// Map Z increases southwards. Positive offsets are right of the exported
// way. An explicit side tag takes precedence over the default cross-section.
export function curbSides(e:Edge,p:Point,edges:Edge[],purpose:'sidewalk'|'impact'='sidewalk'):[boolean,boolean]{
  if(e.r.open)return [false,false]
  const {sidewalk:s,w}=e.r
  let left=!s||s==='left'||s==='both',right=!s||s==='right'||s==='both'
  for(const o of edges){
    if(o.r.bridge)continue
    // Opposing carriageways can each propose a phantom sidewalk on
    // the same narrow median. Keep explicit tags and mapped paths.
    if(!s&&left&&e.r.oneway&&e.r.name&&o.r.oneway&&o.r.name===e.r.name&&o.r!==e.r
      &&(e.b[0]-e.a[0])*(o.b[0]-o.a[0])+(e.b[1]-e.a[1])*(o.b[1]-o.a[1])<0){
      const offset=parallel(e,o,p)
      if(offset!==undefined&&offset<0){
        // Between two three-lane roads even a 9 m strip can be a
        // planted divider. Never infer across the 20 m edge index halo.
        const gap=-offset-(w+o.r.w)/2
        // Removing the walk leaves a physical kerb at the grass edge.
        if(gap<7||purpose==='sidewalk'&&-offset<20&&gap<Math.min(w,o.r.w))left=false
      }
    }
    // Only replace an inferred shoulder. A mapped, unclassified walk
    // must border a narrow verge, not a distant parallel park path.
    const plain=!s&&!o.r.footway&&o.r.type==='footway'&&o.len>=16&&o.r.w>=1.5
    if(!plain&&o.r.footway!=='sidewalk')continue
    const signed=parallel(e,o,p,plain)
    if(!signed)continue
    const gap=Math.abs(signed)-w/2
    if(plain){
      const verge=gap-o.r.w/2
      if(verge<.4||verge>2.7)continue
    }else if(gap<-.52||gap>14.4)continue
    if(signed<0)left=false
    else right=false
  }
  return [left,right]
}

function facade(w:World,p:Point,nx:number,nz:number,limit:number){
  const q:Point=[p[0]+nx*limit,p[1]+nz*limit]
  let back=Infinity
  for(const b of w.near(...q).walls){
    const shops=pavedFronts(b)
    if(!shops)continue
    for(const {a,end:c} of walls(b)){
      if(!shops.has(a))continue
      const u=c[0]-a[0],v=c[1]-a[1],den=nx*v-nz*u
      if(Math.abs(den)<Math.hypot(u,v)*.91||Math.abs(den)<.01)continue
      const x=a[0]-p[0],z=a[1]-p[1]
      const k=(x*nz-z*nx)/den,t=(x*v-z*u)/den
      if(k>=0&&k<=1&&t>0&&t<back)back=t
    }
  }
  if(back>limit)return 0
  const mid:Point=[p[0]+nx*back*.5,p[1]+nz*back*.5],cell=w.near(...mid)
  if(cell.areas.some(a=>['grass','wood','park','water','parking','pitch'].includes(a.type)&&inArea(...mid,a)))return 0
  if(cell.edges.some(e=>(isDrive(e.r)||isRail(e.r))&&distance(mid,nearest(...mid,e.a,e.b))<e.r.w*.5))return 0
  return back
}

export function stripAt(w:World,e:Edge,p:Point){
  const cell=w.near(...p)
  let gap=Infinity,side=0,avenue=false
  if(e.r.footway==='sidewalk'||e.r.type==='footway'&&!e.r.footway)for(const o of cell.edges){
    if(!isDrive(o.r)||o.r.bridge||kerbless(o.r)||o.r.w<4.4)continue
    const signed=parallel(e,o,p)
    if(!signed)continue
    const d=Math.abs(signed)-o.r.w*.5
    if(d<-.52||d>14.4||d>=gap)continue
    side=Math.sign(signed);gap=d
    avenue=o.r.name==='Соборний проспект'
  }
  const nx=-(e.b[1]-e.a[1])/e.len,nz=(e.b[0]-e.a[0])/e.len
  const frontage=side?facade(w,p,-side*nx,-side*nz,avenue?(e.r.id===163458171?8.4:6.8):4.15):0
  const width=walkWidth(e.r,avenue)
  const toward=gap<width/2+1?Math.max(width/2,gap+.1):width/2
  // A mapped sidewalk can fall just inside an estimated carriageway.
  // Recover the walking width on the land side before asphalt overpaints
  // the overlap. Preserve surveyed widths and the authored avenue strips.
  const inset=ribbonInset(e,avenue,side,gap,width)
  const away=Math.max(width/2+inset,frontage+.19)
  return {width,avenue,frontage,side,gap,inset,left:side>0?away:toward,right:side<0?away:toward}
}

function ribbonInset(e:Edge,avenue:boolean,side:number,gap:number,width:number){
  if(!side||avenue||e.r.widthTagged||e.r.footway!=='sidewalk'||e.r.bridge)return 0
  return Math.max(0,width/2-gap)
}

export interface Band {
  a:Point;b:Point;width:number;ink:string;finish?:string
}
type Verge={a:Point;b:Point;road:Road}
type Plan={walks:Band[];margins:Band[];verges:Verge[]}
const cache=new WeakMap<Cell,Plan>()
const segments=new WeakMap<Edge,Plan>()
const footMargins=new WeakMap<Edge,Band[]>()
const recovered=new WeakMap<Edge,Band[]>()
export function displacedWalks(w:World,e:Edge){
  segmentPlan(w,e,false)
  return recovered.get(e)??[]
}
export function sidewalkBands(w:World,e:Edge){
  if(!isDrive(e.r)||e.r.w<=4||kerbless(e.r)||e.r.bridge||closeRoads.has(e.r.id)||looseRoad(e.r))return []
  segmentPlan(w,e,true)
  return footMargins.get(e)??[]
}

export function crossingCut(links:Edge[],x:number,z:number){
  return links.some(e=>e.r.footway==='crossing'&&!e.r.bridge&&
    distance([x,z],nearest(x,z,e.a,e.b))<walkWidth(e.r,false)/2+.86)
}

export function onPaving(bands:Band[],x:number,z:number){
  return bands.some(({a,b,width})=>distance([x,z],nearest(x,z,a,b))<width/2+.32)
}

/** Paving beside the kerb of a street without a mapped pavement. */
export const sidewalkWidth=(r:{w:number})=>r.w>7?2.5:1.625

// Sample each OSM segment once. The cell owning a sample, rather than the
// cell being painted, decides the cross section on both sides of a seam.
function segmentPlan(w:World,e:Edge,drive:boolean){
  const known=segments.get(e)
  if(known)return known
  const result:Plan={walks:[],margins:[],verges:[]}
  const {a,b,len,r}=e
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
  const at=(along:number,side=0):Point=>[a[0]+dx*along-dz*side,a[1]+dz*along+dx*side]
  const n=Math.ceil(len/(drive?4:2.45)),step=len/n
  const margin=sidewalkWidth(r)
  let lastLeft:Band|undefined,lastRight:Band|undefined
  const usable:Band[]=[]
  let last:Band|undefined
  function extend(start:number,side:number,prev?:Band){
    const offset=side*(r.w+margin)*.5
    const end=at(start+step,offset)
    if(prev){prev.b=end;return prev}
    const band={a:at(start,offset),b:end,width:margin,ink:'#0000de'}
    result.margins.push(band)
    return band
  }
  for(let k=0;k<n;k++){
    const d=k*step,p=at(d+step*.5)
    if(drive){
      const [left,right]=curbSides(e,p,w.near(...p).edges)
      lastLeft=left?extend(d,-1,lastLeft):undefined
      lastRight=right?extend(d,1,lastRight):undefined
    }else{
      const {left,right,avenue,gap,side,frontage,width,inset}=stripAt(w,e,p)
      // Only add a parallel route where the centreline itself fails the
      // traffic clearance. Keep intersections on the surveyed graph.
      if(inset&&gap<.58){
        const shift=-side*(inset-.24)
        const a=at(d,shift),b=at(d+step,shift)
        if(last&&distance(last.b,a)<.1)last.b=b
        else{last={a,b,width,ink:pavementInk(r)};usable.push(last)}
      }else last=undefined
      // Unspecialised footways already have a narrow stroke. Only bridge
      // the gap to a mapped retail frontage beside a parallel street.
      if(!r.footway&&!frontage&&width<=r.w)continue
      const offset=(right-left)*.5
      result.walks.push({a:at(d,offset),b:at(d+step,offset),width:left+right,
        ink:pavementInk(r),finish:avenue&&(!r.surface||r.surface==='paved')?'#ff0000':
            r.surface==='paving_stones'||(!r.surface&&width>r.w&&!r.footway)?'#0000ff':'#000000'})
      const border=side>0?right:-left
      if(avenue&&gap>Math.abs(border)+1.3&&gap<13){
        result.verges.push({a:at(d,border),b:at(d+step,border),road:r})
      }
    }
  }
  // Foot traffic follows the two narrow strips even when a single wide
  // stroke paints both. A merged path would put people in moving traffic.
  if(drive)footMargins.set(e,result.margins)
  else if(usable.length)recovered.set(e,usable)
  // Preserve the continuous original shoulder around bends without any
  // mapped side constraints. Avoid two offset strokes with gaps at corners.
  if(drive&&lastLeft&&lastRight&&result.margins.length===2&&
    distance(lastLeft.a,lastLeft.b)>len-.01&&distance(lastRight.a,lastRight.b)>len-.01){
    result.margins=[{a,b,width:r.w+2*margin,ink:'#0000de'}]
  }
  segments.set(e,result)
  return result
}

export function pavement(w:World,c:Cell):Plan{
  const known=cache.get(c)
  if(known)return known
  const result:Plan={walks:[],margins:[],verges:[]}
  const x=c.i*size,z=c.j*size
  const nearby=({a,b}:{a:Point;b:Point})=>Math.max(a[0],b[0])>=x-20&&Math.min(a[0],b[0])<=x+size+20&&
    Math.max(a[1],b[1])>=z-20&&Math.min(a[1],b[1])<=z+size+20
  for(const e of c.outerEdges?c.edges.concat(c.outerEdges):c.edges){
    const {r}=e
    if(r.bridge||closeRoads.has(r.id))continue
    const drive=isDrive(r)&&r.w>4&&!kerbless(r)&&!looseRoad(r)
    if(!drive&&!r.footway&&r.type!=='footway')continue
    const plan=segmentPlan(w,e,drive)
    for(const b of plan.margins)if(nearby(b))result.margins.push(b)
    for(const b of plan.walks)if(nearby(b))result.walks.push(b)
    for(const b of plan.verges)if(nearby(b))result.verges.push(b)
  }
  cache.set(c,result)
  return result
}

export function paintBands(g:CanvasRenderingContext2D,bands:Band[],mask=false){
  g.save()
  g.lineCap='round'
  for(const band of bands){
    const {a,b,width,ink,finish}=band
    g.strokeStyle=mask?(finish??'#000000'):ink
    g.beginPath()
    g.moveTo(...a);g.lineTo(...b)
    g.lineWidth=width
    g.stroke()
  }
  g.restore()
}

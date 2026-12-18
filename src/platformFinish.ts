import {distance,isDrive,isRail,nearest,size,type Cell,type World} from './geography.ts'
import type {MapDetail} from './mapDetail.ts'
import {apron,pad,platform,shelterSize} from './platforms.ts'
import {finishFor} from './roadFinish.ts'
import {earthShoulder} from './stopPlan.ts'

// The red kerb course is visible on the Metalurhiv approach looking towards
// McDonald's in Mylenko's 2015 walk. Keep the other platforms independent.
const banded='stop/13432089245'
export function landing(w:World,r:MapDetail){
  if(r.kind!=='bus_stop'&&r.kind!=='shelter')return
  if(r.surface&&r.surface!=='paving_stones'&&r.surface!=='concrete'&&r.surface!=='paved')return
  if(earthShoulder(w,r))return
  const [p]=r.p,angle=r.angle??0,cos=Math.cos(angle),sin=Math.sin(angle)
  const {edge,d,q}=w.street(...p,false,true)
  const {width,depth}=apron(r)
  const back=depth/2+pad.back
  let front=depth/2+pad.front
  if(edge){
    const gap=d-edge.r.w/2
    const aligned=((p[0]-q[0])*sin-(p[1]-q[1])*cos)/Math.max(d,.01)>.98
    if(aligned&&gap>0)front=gap<8?gap:Math.min(front,gap)
  }
  // A footway elsewhere in the cell cannot supply a material. Its
  // measured strip must overlap the platform centre or touch its edge.
  let measured='',best=Infinity
  if(!r.surface)for(const e of w.near(...p).edges){
    if(e.r.bridge||isDrive(e.r)||isRail(e.r)||!e.r.surface)continue
    const gap=distance(p,nearest(...p,e.a,e.b))-e.r.w*.5
    if(gap<best&&gap<.35){
      best=gap
      measured=finishFor(e.r)
    }
  }
  if(measured&&!['walk','plates','concrete','pavers','unknown'].includes(measured))return
  const blocks=r.surface==='paving_stones'||measured==='pavers'||(!r.surface&&!measured&&!!platform(r.id))
  const border=blocks&&r.id===banded
  const halfWidth=width/2+pad.end
  return {cos,sin,halfWidth,back,front,blocks,border}
}

type Row=[number,number,number,number]
const plans=new WeakMap<Cell,Row[]>()

// Share the owner's local frame across neighbouring cells. Three vec4s
// per stop avoid a new sampler on the 16-texture WebGL2 path.
export function landingRows(w:World,c:Cell){
  const cached=plans.get(c)
  if(cached)return cached
  const rows:Row[]=[]
  for(const r of c.covers){
    const plan=landing(w,r)
    if(!plan)continue
    const {cos,sin,halfWidth,back,front,blocks,border}=plan
    const [x,z]=r.p[0],radius=Math.hypot(halfWidth,Math.max(back,front))+.25
    if(Math.abs(x-(c.i+.5)*size)>size/2+radius||Math.abs(z-(c.j+.5)*size)>size/2+radius)continue
    const spec=platform(r.id)
    const cover=!!r.stop?.shelter||r.kind==='shelter'
    rows.push([x,z,cos,sin],[halfWidth,back,front,blocks?1:0],
      [Number(border),cover?(spec?halfWidth-6-pad.end:shelterSize(r).length*.5):0,
      Number(r.stop?.bench||r.kind==='shelter'),Number(!!spec)])
  }
  plans.set(c,rows)
  return rows
}

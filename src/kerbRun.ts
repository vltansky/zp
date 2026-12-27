import {distance,type Edge} from './geography.ts'
import type {Point,Road} from './types.ts'

// Each streamed cell sees only some edges. Resolve both banks from the complete
// way so a shared vertex has the same position on either side of a cell seam.
const offsets=new WeakMap<Road,Map<Point,Point>>()
function joints(r:Road){
  const cached=offsets.get(r)
  if(cached)return cached
  const points:Point[]=[],aliases=new Map<Point,Point>()
  for(const p of r.p){
    const last=points.at(-1)
    if(last&&distance(p,last)<.01)aliases.set(p,last)
    else points.push(p)
  }
  const closed=points.length>2&&distance(points[0],points.at(-1)!)<.01
  const end=points.length-1
  const map=new Map<Point,Point>()
  for(const [i,p] of points.entries()){
    const a=points[i-1]??(closed?points[end-1]:p)
    const b=points[i+1]??(closed?points[1]:p)
    const l=distance(a,p),h=distance(b,p)
    const tx=(p[0]-a[0])/(l||1),tz=(p[1]-a[1])/(l||1)
    const ux=(b[0]-p[0])/(h||1),uz=(b[1]-p[1])/(h||1)
    const radius=r.w/2+.11
    const den=1+tx*ux+tz*uz
    // Offset lines intersect along the angle bisector. Limit the tangent
    // consumed by either end of short edges so concave runs never reverse.
    const tangent=radius*Math.abs(tx*uz-tz*ux)/den
    const scale=Math.min(1,1.45*Math.sqrt(den/2),tangent>0?.45*Math.min(l,h)/tangent:1)
    const k=den<.05?0:radius*scale/den
    map.set(p,[-(tz+uz)*k,(tx+ux)*k])
  }
  for(const [p,target] of aliases)map.set(p,map.get(target)!)
  offsets.set(r,map)
  return map
}

// Paint and tyre masks use positive offsets to the left of travel.
export function lanePath(r:Road,offset:number):Point[]{
  if(!offset)return r.p
  const map=joints(r),k=-offset/(r.w/2+.11)
  return r.p.map(p=>{
    const [x,z]=map.get(p)!
    return [p[0]+k*x,p[1]+k*z]
  })
}

export function kerbRun(e:Edge,side:number){
  const map=joints(e.r)
  function point(p:Point):Point{
    const [x,z]=map.get(p)!
    return [p[0]+side*x,p[1]+side*z]
  }
  const a=point(e.a),b=point(e.b)
  const length=distance(a,b),count=Math.max(1,Math.round(length/2.5))
  return {a,b,length,count}
}

export function* kerbStones(e:Edge){
  for(const side of [-1,1]){
    const run=kerbRun(e,side)
    const tx=(e.b[0]-e.a[0])/e.len,tz=(e.b[1]-e.a[1])/e.len,radius=e.r.w/2+.11
    // When the joint was clipped, end the kerb one radius before the turn.
    // Interpolating to a clipped joint would pull an entire long run into traffic.
    function end(p:Point,base:Point,dir:number):Point{
      const gap=side*((p[1]-base[1])*tx-(p[0]-base[0])*tz)
      if(gap>=radius-.001)return p
      return [base[0]+radius*(tx*dir-tz*side),base[1]+radius*(tz*dir+tx*side)]
    }
    const a=end(run.a,e.a,1),b=end(run.b,e.b,-1)
    const length=(b[0]-a[0])*tx+(b[1]-a[1])*tz
    if(length<.05)continue
    const count=Math.max(1,Math.round(length/2.5))
    const dx=(b[0]-a[0])/count,dz=(b[1]-a[1])/count,angle=-Math.atan2(dz,dx)
    for(let i=0;i<count;i++){
      const x=a[0]+dx*(i+.5),z=a[1]+dz*(i+.5)
      yield {x,z,dx,dz,angle,span:length/count,n:Math.round(e.start/2.5)+i}
    }
  }
}

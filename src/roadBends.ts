import {damName} from './damba.ts'
import {sobornyiSection} from './places/terrain/sobornyiRoad.ts'
import type {City,Point,Road} from './types.ts'

export const surveyPath=new WeakMap<Point[],Point[]>()

function arterial(r:Road){
  return !r.bridge&&!r.footway&&r.name!==damName&&sobornyiSection(r)!=='approach'&&
    (!r.surface||r.surface==='asphalt'||r.surface==='paved')&&
    (r.type==='primary'||r.type==='secondary'||r.type==='trunk')
}

// Round only the middle of ordinary bends. The end tangents stay on the
// surveyed legs, so a turn never rotates the approach to the next junction.
function bend(a:Point,b:Point,c:Point,half:number){
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),h=Math.hypot(c[0]-b[0],c[1]-b[1])
  if(Math.min(l,h)<12)return
  const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,x=(c[0]-b[0])/h,z=(c[1]-b[1])/h
  const cos=u*x+v*z
  if(cos>Math.cos(4*Math.PI/180)||cos<Math.cos(40*Math.PI/180))return
  const sine=Math.sqrt((1-cos)/2)
  // Maximum deviation from the control point is d*sin(angle/2)/2.
  // Leave room for the opposite bend and keep the inside curb unfolded.
  const d=Math.min(16,.38*l,.38*h,1.4/sine)
  if(d*(1+cos)/(2*sine)<half+3)return
  const count=Math.max(2,Math.ceil(Math.acos(cos)/(7*Math.PI/180)))
  const points:Point[]=[]
  for(let j=0;j<=count;j++){
    const t=j/count,start=d*(1-t)**2,end=d*t*t
    points.push([b[0]-u*start+x*end,b[1]-v*start+z*end])
  }
  return {points,d}
}

export function roundArterials(roads:Road[],city:Pick<City,'items'|'signals'>){
  // Only count vertices belonging to a candidate way. Shared coordinates
  // also include rail crossings, footways and self-intersections.
  // Centimetre grid, with room for over 40 km on the second axis.
  const keyOf=(p:Point)=>Math.round(p[0]*100)*4194304+Math.round(p[1]*100)
  const uses=new Map<number,number>()
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
  for(let i=0;i<roads.length;i++){
    const r=roads[i]
    if(!arterial(r))continue
    const pts=r.p
    for(let j=0;j<pts.length;j++){
      const p=pts[j],x=p[0],z=p[1]
      if(x<minX)minX=x;if(z<minZ)minZ=z;if(x>maxX)maxX=x;if(z>maxZ)maxZ=z
      uses.set(keyOf(p),0)
    }
  }
  for(let i=0;i<roads.length;i++){
    const pts=roads[i].p
    for(let j=0;j<pts.length;j++){
      const p=pts[j],x=p[0],z=p[1]
      if(x<minX||x>maxX||z<minZ||z>maxZ)continue
      const key=keyOf(p),n=uses.get(key)
      if(n!==undefined)uses.set(key,n+1)
    }
  }
  // Index controls in 32 m strips. Each bend only needs to look at
  // crossings, signals and bus stops inside its own short approach.
  const anchors=new Map<number,Point[]>()
  function protect(p:Point){
    const k=Math.floor(p[0]/32)
    if(!anchors.has(k))anchors.set(k,[])
    anchors.get(k)!.push(p)
  }
  function nearControl(b:Point,radius:number){
    for(let i=Math.floor((b[0]-radius)/32);i<=Math.floor((b[0]+radius)/32);i++){
      const row=anchors.get(i)
      if(row?.some(([x,z])=>(x-b[0])**2+(z-b[1])**2<radius*radius))return true
    }
    return false
  }
  for(const item of city.items)if(item.type==='crossing'||item.type==='bus_stop')protect(item.p)
  for(const signal of city.signals??[])protect(signal.p)
  for(const [index,r] of roads.entries()){
    if(!arterial(r)||r.p.length<3)continue
    const p:Point[]=[r.p[0]]
    for(let i=1;i<r.p.length-1;i++){
      const b=r.p[i]
      const arc=uses.get(keyOf(b))===1&&bend(r.p[i-1],b,r.p[i+1],r.w/2)
      if(arc&&!nearControl(b,arc.d+r.w/2+4))p.push(...arc.points)
      else p.push(b)
    }
    p.push(r.p.at(-1)!)
    if(p.length>r.p.length){
      surveyPath.set(p,r.p)
      roads[index]={...r,p}
    }
  }
}

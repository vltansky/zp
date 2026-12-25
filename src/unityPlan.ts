import {terrainStep,terrainY} from './lawnField.ts'
import {nearest,distance} from './geography.ts'
import type {Point,Road} from './types.ts'

// OSM 13666332010 and 9028238406. The viewing deck and the earthwork
// follow the bends of way 502444638 rather than the museum roof.
export const ring:Point=[-2904.13,-1218.96],pole:Point=[-2913.21,-1215.48]
export const ringYaw=-.33
export const summit:Point=[-2903,-1221]
export const deckRadius=13.3
// OSM 13347434968-71 (historic=cannon) are the four corners of redoubt
// way 1455401976. Each muzzle faces outward along its corner's capital,
// away from the redoubt centre, so no two guns cover each other.
const corners:[number,Point][]=[
  [13347434968,[-2850.46,-1161.28]],
  [13347434969,[-2832.54,-1167.16]],
  [13347434970,[-2842.53,-1184.68]],
  [13347434971,[-2858.89,-1177.11]],
]
export const redoubtCentre:Point=[
  corners.reduce((s,[,p])=>s+p[0],0)/corners.length,
  corners.reduce((s,[,p])=>s+p[1],0)/corners.length,
]
// Local +z is the muzzle: a frame with this yaw sends it to (sin yaw, cos yaw).
export const displays=corners.map(([node,p])=>({node,p,
  yaw:Math.atan2(p[0]-redoubtCentre[0],p[1]-redoubtCentre[1])}))

type Ground=(x:number,z:number)=>number
// Sample the same four-metre triangles as the ground mesh. A smooth
// analytic mound alone leaves the foot of a post floating on the slope.
export function unityGrade(surface:Ground,roads:Road[]):Ground{
  const path=roads.find(r=>r.id===502444638)?.p??[]
  let length=0
  const spans=path.slice(1).map((b,i)=>{
    const a=path[i],start=length
    length+=distance(a,b)
    return {a,b,start}
  })
  const base=path.length?surface(...path[0]):0
  const step=terrainStep,n=116/step+1,left=-2960,north=-1280
  const lifts=new Float32Array(n*n)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const x=left+i*step,z=north+j*step
    const radius=Math.hypot(x-summit[0],(z-summit[1])*(z>summit[1]?1.18:1))
    const t=Math.max(0,Math.min(1,(46-radius)/30))
    const original=surface(x,z)
    const rise=(64.25-original)*t*t*(3-2*t)
    // A radial profile alone drops on the outer turn. Blend in the
    // grade along the entire mapped approach, including both hairpins.
    let gap=9,at=0
    for(const {a,b,start} of spans){
      const q=nearest(x,z,a,b),d=Math.hypot(q[0]-x,q[1]-z)
      if(d<gap){gap=d;at=start+distance(a,q)}
    }
    const u=Math.max(0,(gap-2)/7)
    const ramp=base+(64.25-base)*Math.min(1,at/Math.max(1,length-25))
    lifts[j*n+i]=rise+(ramp-original-rise)*(1-u*u*(3-2*u))
  }
  return (x,z)=>x<=left||x>=left+116||z<=north||z>=north+116?0:
    terrainY(x-left,z-north,n-1,i=>lifts[i])
}

function ringPoint(d:number):Point{
  return [ring[0]+d*Math.cos(ringYaw),ring[1]-d*Math.sin(ringYaw)]
}

// Both rendering and physics cut the railing wherever the mapped spiral
// meets the terrace. Test half spans too, so a bend cannot clip a post.
const at=(angle:number):Point=>[summit[0]+Math.cos(angle)*deckRadius,summit[1]+Math.sin(angle)*deckRadius]
export function unityRim(roads:Road[]){
  const trail=roads.find(r=>r.id===502444638)
  const clear=(p:Point)=>!trail||trail.p.every((b,i)=>!i||
    distance(p,nearest(...p,trail.p[i-1],b))>trail.w/2+.42)
  const result:[Point,Point][]=[]
  for(let i=0;i<48;i++){
    if(i<3||i>=44)continue
    const a=i*Math.PI/24,b=(i+1)*Math.PI/24
    if(clear(at(a))&&clear(at(b))&&clear(at((a+b)/2)))result.push([at(a),at(b)])
  }
  if(!trail)return result
  // Sweep the outer rail along the mapped bends. Keep both landings
  // clear and check each short span against all legs of the switchback.
  const axis=trail.p
  let last:Point|undefined
  for(let i=1;i<axis.length-1;i++){
    const [x,z]=axis[i],before=axis[i-1],next=axis[i+1]
    const dx=next[0]-before[0],dz=next[1]-before[1]
    const scale=(trail.w/2+.51)/(Math.hypot(dx,dz)||1)
    const q:Point=[x-dz*scale,z+dx*scale]
    if(last&&distance(q,summit)>deckRadius+1){
      const steps=Math.ceil(distance(last,q)/2.4)
      const start=last
      let a=start
      for(let j=1;j<=steps;j++){
        const b:Point=[start[0]+(q[0]-start[0])*j/steps,start[1]+(q[1]-start[1])*j/steps]
        if(clear(a)&&clear(b)&&clear([(a[0]+b[0])/2,(a[1]+b[1])/2]))result.push([a,b])
        a=b
      }
    }
    last=q
  }
  return result
}

export function unityBarriers(roads:Road[],line:(a:Point,b:Point,r:number,bridge?:boolean,fence?:number)=>void){
  line(pole,pole,.73)
  // Only the two feet meet the pavement. Keep the opening traversable.
  for(const side of [-1,1])line(ringPoint(side*1.5),ringPoint(side*2.32),.49)
  for(const [a,b] of unityRim(roads))line(a,b,.065,false,1.1)
  for(const {p:[x,z],yaw} of displays){
    const end=(s:number):Point=>[x+s*Math.sin(yaw),z+s*Math.cos(yaw)]
    line(end(-.52),end(.52),.72)
  }
}

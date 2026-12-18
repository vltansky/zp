import type {Point,Elevation} from './types.ts'

type Section={ring:Point[];level:number;joints:Map<Point,number>}

// Slice only the rendered shell. Keep the unsplit footprint as the owner
// of addresses, surveyed passages, player collisions and door plans.
export function terraces(ring:Point[],height:Elevation,keep:Point[]){
  const next=(i:number)=>ring[(i+1)%ring.length]
  let u=0,v=0,length=0
  for(const [i,[x,z]] of ring.entries()){
    const [a,b]=next(i),d=Math.hypot(a-x,b-z)
    if(d>length){length=d;u=(a-x)/d;v=(b-z)/d}
  }
  if(length<51)return
  const along=([x,z]:Point)=>x*u+z*v
  const across=ring.map(([x,z])=>z*u-x*v)
  const lo=Math.min(...across),hi=Math.max(...across),middle=(lo+hi)/2
  if(hi-lo<7||hi-lo>27||across.some(d=>Math.min(hi-d,d-lo)>1.21))return
  const marks=ring.map(along),start=Math.min(...marks),end=Math.max(...marks)
  const grade=(s:number)=>height(s*u-middle*v,s*v+middle*u)
  const delta=grade(end)-grade(start)
  if(Math.abs(delta)<3.7)return
  const n=Math.min(Math.floor((end-start)/22),Math.ceil(Math.abs(delta)/3))
  const bounds=[start]
  // Shift the seam instead of moving a door or clipping an arch.
  // A short search keeps the surviving bays wide enough for a landing.
  for(let j=1;j<n;j++){
    const ideal=start+j*(end-start)/n
    const cut=[0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6].map(d=>ideal+d).find(s=>
      s-bounds.at(-1)!>17&&end-s>17&&marks.every(a=>Math.abs(a-s)>4)&&
      keep.every(p=>Math.abs(along(p)-s)>3.25))
    if(cut===undefined)return
    bounds.push(cut)
  }
  bounds.push(end)
  const levels=bounds.slice(1).map((b,i)=>grade((bounds[i]+b)/2))
  if(levels.some((h,i)=>i>0&&(h-levels[i-1])*delta<=0))return
  const sections:Section[]=[]
  for(const [i,level] of levels.entries()){
    const l=bounds[i],r=bounds[i+1],points:Point[]=[],joints=new Map<Point,number>()
    const seams=new Map<Point,number>()
    for(const [j,p] of ring.entries()){
      const q=next(j),a=marks[j],b=along(q)
      if(a>=l&&a<=r)points.push(p)
      for(const s of a<b?[l,r]:[r,l]){
        if(s<=Math.min(a,b)||s>=Math.max(a,b))continue
        const t=(s-a)/(b-a),k:Point=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
        seams.set(k,s)
        points.push(k)
      }
    }
    for(const [j,p] of points.entries()){
      const s=seams.get(p)
      if(s!==undefined&&s===seams.get(points[(j+1)%points.length]))joints.set(p,levels[s===l?i-1:i+1])
    }
    if(joints.size!==Number(i>0)+Number(i<n-1))return
    sections.push({ring:points,level,joints})
  }
  return sections
}


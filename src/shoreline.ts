import type {Area,Point} from './types.ts'

type Segment=[Point,Point]
type Test=(x:number,z:number)=>boolean
const size=16
const strip=(z:number)=>Math.floor(z/size)
// Edges this close to a square count as crossing it, so rounding on the exact
// test can never disagree with the stored answer.
const slack=.01
const dry=1,wet=2,mixed=3

// A river polygon's bounding box includes entire inland districts. Reuse
// the exact ray test on just the edges spanning this horizontal strip.
function ring(points:Point[]):Test{
  const rows=new Map<number,Segment[]>()
  let left=Infinity,right=-Infinity
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j]
    left=Math.min(left,a[0]);right=Math.max(right,a[0])
    // The ray never crosses a level edge, but the edge still splits the
    // squares below into water and land.
    const segment:Segment=[a,b]
    for(let k=strip(Math.min(a[1],b[1]));k<=strip(Math.max(a[1],b[1]));k++){
      const row=rows.get(k)
      if(row)row.push(segment)
      else rows.set(k,[segment])
    }
  }
  const exact=(row:Segment[],x:number,z:number)=>{
    let yes=false
    // Keep the original endpoint order and half-open crossing convention.
    // Reversing the arithmetic can flip a point exactly on the waterfront.
    for(const [[ax,az],[bx,bz]] of row){
      if((az>z)!=(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
    }
    return yes
  }
  // Traffic, people and birds ask about the same streets many times a frame. A
  // square no edge enters has one answer, kept after its first question; only
  // squares on the waterfront run the ray test again. Edges never change, so
  // the answers never expire.
  const first=strip(left),width=strip(right)-first+1
  const known=new Map<number,Uint8Array>()
  const entered=(row:Segment[],i:number,k:number)=>{
    const l=i*size-slack,r=(i+1)*size+slack,t=k*size-slack,b=(k+1)*size+slack
    return row.some(([p,q])=>Math.max(p[0],q[0])>=l&&Math.min(p[0],q[0])<=r&&
      Math.max(p[1],q[1])>=t&&Math.min(p[1],q[1])<=b)
  }
  return (x,z)=>{
    if(!(x>=left&&x<=right))return false
    const k=strip(z),row=rows.get(k)
    if(!row)return false
    let squares=known.get(k)
    if(!squares)known.set(k,squares=new Uint8Array(width))
    const i=strip(x)
    const held=squares[i-first]
    if(held===dry||held===wet)return held===wet
    if(held===mixed)return exact(row,x,z)
    const yes=exact(row,x,z)
    squares[i-first]=entered(row,i,k)?mixed:yes?wet:dry
    return yes
  }
}

export function shoreline(area:Area):Test{
  const outer=ring(area.p),holes=area.holes?.map(ring)
  return (x,z)=>outer(x,z)&&!holes?.some(hit=>hit(x,z))
}

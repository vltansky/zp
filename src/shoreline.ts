import type {Area,Point} from './types.ts'

type Segment=[Point,Point]
type Test=(x:number,z:number)=>boolean
const strip=(z:number)=>Math.floor(z/16)

// A river polygon's bounding box includes entire inland districts. Reuse
// the exact ray test on just the edges spanning this horizontal strip.
function ring(points:Point[]):Test{
  const rows=new Map<number,Segment[]>()
  let left=Infinity,right=-Infinity
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j]
    left=Math.min(left,a[0]);right=Math.max(right,a[0])
    if(a[1]===b[1])continue
    const segment:Segment=[a,b]
    for(let k=strip(Math.min(a[1],b[1]));k<=strip(Math.max(a[1],b[1]));k++){
      const row=rows.get(k)
      if(row)row.push(segment)
      else rows.set(k,[segment])
    }
  }
  return (x,z)=>{
    if(x<left||x>right)return false
    const row=rows.get(strip(z))
    if(!row)return false
    let yes=false
    // Keep the original endpoint order and half-open crossing convention.
    // Reversing the arithmetic can flip a point exactly on the waterfront.
    for(const [[ax,az],[bx,bz]] of row){
      if((az>z)!=(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
    }
    return yes
  }
}

export function shoreline(area:Area):Test{
  const outer=ring(area.p),holes=area.holes?.map(ring)
  return (x,z)=>outer(x,z)&&!holes?.some(hit=>hit(x,z))
}

import {facadeEntry} from './stairBays.ts'
import {windowCount} from './buildingStyle.ts'
import type {Elevation,Point} from './types.ts'
import type {Frontage} from './storefronts.ts'

type Fronts=Map<Point,Frontage[]>
export type WingSection={ring:Point[];level:number;joints?:Map<Point,number>;shops?:Fronts}
type Cut={edge:number;at:Point}
const next=(p:Point[],i:number)=>p[(i+1)%p.length]
const span=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])

function piece(p:Point[],a:Cut,b:Cut){
  const points=[a.at]
  for(let i=a.edge;i!==b.edge;i=(i+1)%p.length)points.push(next(p,i))
  points.push(b.at)
  return points
}

// Keep original node identity for address plates. New nodes occur in
// exactly two rings, with opposite winding on their shared edge.
export function fitWings(p:Point[],height:Elevation,doors:Point[],fronts?:Fronts){
  const seams=new Map<Point,Point>()
  const sections:Required<WingSection>[]=[]
  const fixed=doors.map(at=>({at,r:3.25}))
  const stores:{at:Point;u:number;v:number;shop:Frontage}[]=[]
  for(const [a,shops] of fronts??[]){
    const i=p.indexOf(a)
    if(i<0)return
    const b=next(p,i),w=span(a,b),u=(b[0]-a[0])/w,v=(b[1]-a[1])/w
    for(const shop of shops){
      const at:Point=[a[0]+shop.center*u,a[1]+shop.center*v]
      fixed.push({at,r:shop.width/2+1.46})
      stores.push({at,u,v,shop})
    }
  }

  function divide(ring:Point[],depth:number){
    const heights=ring.map(q=>height(...q)),lo=Math.min(...heights),hi=Math.max(...heights)
    let best:{left:Point[];right:Point[];a:Point;b:Point;score:number}|undefined
    // Search for short chords between nearly parallel opposite walls.
    // A through cut across a courtyard or an existing joint is invalid.
    if(depth<3&&hi-lo>3.64)for(const [i,a] of ring.entries()){
      const b=next(ring,i),w=span(a,b)
      if(w<39||seams.get(a)===b)continue
      const u=(b[0]-a[0])/w,v=(b[1]-a[1])/w
      const project=([x,z]:Point)=>(x-a[0])*u+(z-a[1])*v
      const marks=ring.map(project)
      const n=Math.ceil(w/2)
      for(let j=0;j<n;j++){
        const t=w*j/n
        if(t<16||t>w-16||marks.some(x=>Math.abs(x-t)<3.35))continue
        const hits:Cut[]=[]
        for(const [k,q] of ring.entries()){
          const r=next(ring,k),s=marks[k],e=marks[(k+1)%ring.length]
          if((s<t)===(e<t))continue
          if(seams.get(q)===r||Math.abs(e-s)<.92*span(q,r)){hits.length=0;break}
          const f=(t-s)/(e-s)
          hits.push({edge:k,at:[q[0]+(r[0]-q[0])*f,q[1]+(r[1]-q[1])*f]})
        }
        if(hits.length!==2)continue
        const [l,r]=hits,width=span(l.at,r.at)
        if(width<7||width>28||fixed.some(({at,r})=>Math.abs(project(at)-t)<r))continue
        const left=piece(ring,l,r),right=piece(ring,r,l)
        // Maximise relief removed on both sides. Penalise tiny fragments
        // so an elbow stays with its nearest complete stairwell.
        const range=(q:Point[])=>{
          const y=q.map(p=>height(...p))
          return Math.max(...y)-Math.min(...y)
        }
        const score=hi-lo-Math.max(range(left),range(right))-.003*Math.abs(t-w/2)
        if(score>.67&&(!best||score>best.score))best={left,right,a:l.at,b:r.at,score}
      }
    }
    if(best){
      seams.set(best.a,best.b);seams.set(best.b,best.a)
      divide(best.left,depth+1);divide(best.right,depth+1)
    }else sections.push({ring,level:(hi+lo)/2,joints:new Map(),shops:new Map()})
  }
  divide(p,0)
  if(sections.length===1)return
  for(const s of sections)for(const [i,a] of s.ring.entries()){
    const b=next(s.ring,i)
    if(seams.get(a)!==b)continue
    const other=sections.find(q=>q!==s&&q.ring.includes(a)&&q.ring.includes(b))
    if(!other)return
    s.joints.set(a,other.level)
  }
  // Rebase each shop once onto a surviving fragment. Never mutate
  // the shared city index or let a higher LOD swallow a storefront.
  for(const {at,u,v,shop} of stores){
    let placed=false
    for(const s of sections)for(const [i,a] of s.ring.entries()){
      const b=next(s.ring,i)
      if(s.joints.has(a))continue
      const x=at[0]-a[0],z=at[1]-a[1],center=u*x+v*z
      if(Math.abs(u*z-v*x)>.001||center<=0||center>=span(a,b))continue
      if(Math.abs((b[0]-a[0])*v-(b[1]-a[1])*u)>.001||(b[0]-a[0])*u+(b[1]-a[1])*v<=0)continue
      if(placed)return
      const row=s.shops.get(a)??[]
      row.push({...shop,center})
      s.shops.set(a,row)
      placed=true
    }
    if(!placed)return
  }
  return sections
}
// When a wing is split its edge numbers restart. Derive shop finishes
// from the original wall and tenant order to keep the previous colours.
export function tenantSeed(ring:Point[],id:number,fronts:Fronts,shop:Frontage){
  for(const [a,shops] of fronts){
    const i=shops.findIndex(s=>s.source===shop.source&&s.name===shop.name)
    if(i>=0)return Math.abs(id+ring.indexOf(a)*643)+i
  }
  return id
}

// Freeze the unsplit facade grid used by the path planner. Segment edge
// indices restart on every roof and cannot select doors themselves.
export function retainedDoors(ring:Point[],levels:number){
  const result:Point[]=[]
  for(const [edge,a] of ring.entries()){
    const b=next(ring,edge),count=windowCount('apartments',levels,span(a,b))
    for(let i=0;i<count;i++){
      if(!facadeEntry(count,i,edge,ring))continue
      const t=(i+.5)/count
      result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
    }
  }
  return result
}

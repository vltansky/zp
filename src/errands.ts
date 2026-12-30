import {mappedPool} from './basinPlan.ts'
import {benchAngle,offset,seatShape} from './benchPlan.ts'
import {bustle} from './bustle.ts'
import {entranceSeats} from './entranceSeats.ts'
import {clearFootway,footPaths,type Step} from './footPaths.ts'
import {clamp,distance,isDrive,isRail,nearest,size,type Cell,type World} from './geography.ts'
import {handsFree} from './handheld.ts'
import {kioskHash} from './kioskTypes.ts'
import {frame,kioskSize} from './mapDetail.ts'
import {sites} from './newYear/plan.ts'
import {winter} from './season.ts'
import type {Point} from './types.ts'

// Where people stop on their way and what they do there. The benches, kiosks,
// fountains and New Year trees are the mapped ones. How many people use them,
// and for how long, is invented for the game: see docs/people-behaviour.md.
type Pastime='bench'|'queue'|'photo'|'pose'
export interface Spot{
  kind:Pastime
  // Where the feet stand, and the way the body faces there.
  x:number;z:number;heading:number
  seed:number
  // The share of passers-by who stop here.
  draw:number
  // The place before this one in the queue.
  ahead?:Spot
  // A bench has to be there: streets leave out some of the mapped ones.
  seat?:Point
}
// Somebody on the way to a spot, at it, or going back to their path.
export interface Visit{spot:Spot;home:Step;from:Point;left:number;there?:boolean;done?:boolean
  // How many more sides of the same sight they have seen.
  round?:number}

// People need this much free room on the way to a spot. Next to a bench it is
// less, for the feet of a sitter are close to the boards.
export const elbow=(s:Spot)=>s.kind==='bench'?.18:.3
// How far off their path people go for it.
export const detour={bench:8,queue:8,photo:26,pose:26}
// From the middle of the boards to the feet of somebody who sits.
const knees=.5
const mix=(a:number,b:number)=>Math.imul(a^Math.imul(b+1,0x9e3779b9)^(a>>>15),0x2c1b3c6d)>>>0
const at=([x,z]:Point,salt:number)=>mix(Math.round(x*100)^Math.imul(Math.round(z*100),0x5bd1e995),salt)
// Somebody whose hands are free for a phone, or who sits without a bag.
function lightly(p:Point,salt:number){
  let seed=at(p,salt)
  while(!handsFree(seed))seed=mix(seed,salt)
  return seed
}

// A clear straight walk. Things that come with the loaded street are asked
// for when somebody sets off.
export function reachable(w:World,a:Point,b:Point){
  const n=Math.max(1,Math.ceil(distance(a,b)/.3))
  let last=w.ground(...a)
  for(let i=1;i<=n;i++){
    const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n,y=w.ground(x,z)
    if(Math.abs(y-last)>.17||!clearFootway(w,x,z))return false
    last=y
  }
  return true
}
// The path a person at a spot came from.
const homes=new WeakMap<Spot,{step?:Step}>()
export function homePath(w:World,s:Spot):Step|undefined{
  let home=homes.get(s)
  if(!home)homes.set(s,home={step:nearestPath(w,s)})
  return home.step&&{...home.step}
}
function nearestPath(w:World,s:Spot):Step|undefined{
  const p:Point=[s.x,s.z],found:{step:Step;d:number;q:Point}[]=[]
  for(const edge of footPaths(w,p,detour[s.kind])){
    if(edge.len<3||edge.access||edge.crossing||edge.r.footway==='crossing')continue
    const u=(edge.b[0]-edge.a[0])/edge.len,v=(edge.b[1]-edge.a[1])/edge.len
    const along=clamp((p[0]-edge.a[0])*u+(p[1]-edge.a[1])*v,.4,edge.len-.4)
    const q:Point=[edge.a[0]+u*along,edge.a[1]+v*along],d=distance(p,q)
    if(d>.4&&d<=detour[s.kind])found.push({step:{edge,at:along,sign:s.seed&1?1:-1},d,q})
  }
  return found.sort((a,b)=>a.d-b.d).slice(0,5).find(f=>reachable(w,f.q,p))?.step
}

function free(w:World,x:number,z:number){
  const c=w.near(x,z)
  return !w.wall(x,z,.34)&&!w.wet(x,z)&&
    !c.edges.some(e=>(isDrive(e.r)||isRail(e.r))&&!e.r.bridge&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+.7)
}

function bench(w:World,out:Spot[],p:Point,angle:number,length:number,draw:number){
  for(const side of [-1,1]){
    const [x,z]=offset(p,angle,side*(length/2-.42))
    const fx=x+Math.sin(angle)*knees,fz=z+Math.cos(angle)*knees
    if(!free(w,fx,fz))continue
    out.push({kind:'bench',x:fx,z:fz,heading:angle,seed:lightly(p,side+3),draw,seat:p})
  }
}

// Up to three people along the front of a kiosk, the first one at the hatch.
function queue(w:World,out:Spot[],r:Cell['details'][number]){
  const h=kioskHash(r.id+'/customer'),busy=bustle(w,...r.p[0])
  const place=frame(r),v=kioskSize(r).depth/2+.86,p=r.p[0],first=(h-.25)*.8
  const paths=footPaths(w,place(first,v),7)
  for(const way of h<.5?[1,-1]:[-1,1]){
    const line:Spot[]=[]
    for(let i=0;i<(busy>.35?3:2);i++){
      const [x,z]=place(first+way*.87*i,v+.07*i),last=line.at(-1)
      // A queue in the middle of a narrow walk would hold everyone up.
      if(!free(w,x,z)||!paths.length||paths.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<(i?.9:1.05)))break
      line.push({kind:'queue',x,z,heading:last?Math.atan2(last.x-x,last.z-z):Math.atan2(p[0]-x,p[1]-z),
        seed:at([x,z],i),draw:(.15+.65*busy)*(last?.6:1),ahead:last})
    }
    if(line.length){out.push(...line);return}
  }
}

// One person stands before the sight, another takes the picture.
function photo(w:World,out:Spot[],p:Point,radius:(angle:number)=>number,count:number,draw:number){
  for(let i=0;i<count;i++){
    const a=(i+.5)*2*Math.PI/count,s=Math.sin(a),c=Math.cos(a),r=radius(a)
    const spot=(d:number):Point=>[p[0]+s*d,p[1]+c*d]
    const near=spot(r+.9),far=spot(r+3.5)
    if(!free(w,...near)||!free(w,...far)||!reachable(w,near,far))continue
    out.push({kind:'photo',x:far[0],z:far[1],heading:a+Math.PI,seed:lightly(far,1),draw},
      {kind:'pose',x:near[0],z:near[1],heading:a,seed:at(near,2),draw:draw*.8})
  }
}

// How far the rim of a pool is from the middle.
function rim(p:Point,ring:readonly Point[]){
  return (a:number)=>{
    const u=Math.sin(a),v=Math.cos(a)
    let far=0
    ring.forEach((q,i)=>{
      const t=ring[(i+1)%ring.length],ex=t[0]-q[0],ez=t[1]-q[1],cross=u*ez-v*ex
      if(Math.abs(cross)<1e-6)return
      const dx=q[0]-p[0],dz=q[1]-p[1],d=(dx*ez-dz*ex)/cross,s=(dx*v-dz*u)/cross
      if(s>=0&&s<=1)far=Math.max(far,d)
    })
    return far
  }
}

const known=new WeakMap<Cell,Spot[]>()
export const planned=(c:Cell)=>known.get(c)
export function pastimes(w:World,c:Cell){
  const saved=known.get(c)
  if(saved)return saved
  const out:Spot[]=[],x0=c.i*size,z0=c.j*size
  const mine=([x,z]:Point)=>x>=x0&&x<x0+size&&z>=z0&&z<z0+size
  for(const r of c.details)if(r.kind==='kiosk'&&mine(r.p[0]))queue(w,out,r)
  // Snow lies on the benches in winter and the fountains are dry.
  if(winter){
    for(const s of sites)if(mine(s.at))photo(w,out,s.at,()=>Math.max(s.r,(s.out??0)*(s.fence==='rail'||s.coils?Math.SQRT2:1)),s.r>4?10:6,.95)
  }else{
    for(const o of c.items){
      if(!mine(o.p))continue
      if(o.type==='bench'){
        // The way street.ts turns the same bench.
        const {edge}=w.street(...o.p,false,true)
        const along=edge?Math.atan2(edge.a[1]-edge.b[1],edge.b[0]-edge.a[0]):0
        bench(w,out,o.p,o.angle??benchAngle(o.p,c.edges,along,(x,z,r)=>w.wall(x,z,r,undefined,false,undefined,false)),
          seatShape(o.seat).length,.16+.12*bustle(w,...o.p))
      }else if(o.type==='fountain'){
        const ring=mappedPool(o)
        if(ring)photo(w,out,o.p,rim(o.p,ring),8,.5)
      }
    }
    for(const s of entranceSeats(w,c))bench(w,out,s.p,s.angle,1.5,.3)
  }
  known.set(c,out)
  return out
}

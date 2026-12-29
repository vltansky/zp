import {trimmedWalk} from './bridgePlan.ts'
import {nearBalka} from './labourParkPlan.ts'
import {nearStem} from './stemClearance.ts'
import {isParkWalk} from './parkWalks.ts'
import {oakClear} from './oakGlade/plan.ts'
import {distance,nearest,within,inArea,isDrive,isRail,size,type Cell,type World} from './geography.ts'
import {inCrossing} from './crossings.ts'
import {finishFor} from './roadFinish.ts'
import {tramAt} from './tramPlan.ts'
import {exitSegments} from './subwayExits.ts'
import {facesHouse,seatBlocks} from './benchPlan.ts'

export interface Fitting {
  kind:'grate'|'lid'|'seat'|'block'
  x:number;z:number;angle:number;seed:number
  yardWalk?:number
}

// OSM barrier=block already tagged in the period snapshot. Keep these
// independent of inferred drainage and yard dressing, including at far LOD.
const blocks:readonly [number,number,number][]=[
  [1351251736,-266.03,-905.46],[1782518473,4896.08,2630.13],[4244201256,-201.17,1315.26]
]
// Map and scene share the road match, even when the owning page is unloaded.
// The road network is immutable after World construction.
const byWorld=new WeakMap<World,readonly Fitting[]>()
export function roadBlocks(w:World){
  const existing=byWorld.get(w)
  if(existing)return existing
  const list:Fitting[]=[]
  for(const [seed,x,z] of blocks){
    const {edge:e,d}=w.street(x,z,false,true)
    if(e&&d<1)list.push({kind:'block',x,z,seed,angle:Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0])+Math.PI/2})
  }
  byWorld.set(w,list)
  return list
}

const streets=new Set(['primary','secondary','tertiary','residential','unclassified'])
const excluded=new Set(['parking','pitch','playground','pedestrian','sand','water','flowerbed'])
const cache=new WeakMap<Cell,Fitting[]>()
export function streetFittings(w:World,c:Cell){
  const cached=cache.get(c)
  if(cached)return cached
  const owns=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  const list=roadBlocks(w).filter(f=>owns(f.x,f.z))
  const clear=(x:number,z:number,r:number)=>owns(x,z)&&!w.wall(x,z,r)&&!w.wet(x,z)&&
    !list.some(p=>Math.hypot(x-p.x,z-p.z)<r+1.55)
  function iron(kind:'lid'|'grate',x:number,z:number,angle:number,seed:number,road:number){
    if(!clear(x,z,.66)||tramAt(c,x,z)||c.crossings.some(o=>inCrossing(o,x,z,1.55)))return
    const {edge,d}=w.street(x,z,false,true)
    if(!edge||edge.r.id!==road||d>edge.r.w/2-.34)return
    if(c.edges.some(e=>e.r!==edge.r&&(isDrive(e.r)||isRail(e.r))&&
      distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+1.6))return
    list.push({x,z,angle,kind,seed})
  }
  // Measure stations from the full way. Repeated cell visits and intermediate
  // vertices must not restart a row or give a fitting two owners.
  for(const e of c.edges){
    const {r,a,b,start,len,total}=e
    if(!streets.has(r.type)||r.w<5.4||finishFor(r)!=='asphalt'||total<31)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=Math.atan2(dz,dx)
    const step=r.w>=7?42:61,phase=9+(r.id%19)
    for(let n=Math.max(0,Math.ceil((start-phase)/step));n*step+phase<Math.min(total-6,start+len);n++){
      const seed=r.id+n*31,u=phase+n*step-start
      const x=a[0]+dx*u,z=a[1]+dz*u,side=seed%2?1:-1
      const v=side*(r.w*.5-.48)
      const slope=w.height(x+dx*3,z+dz*3)-w.height(x-dx*3,z-dz*3)
      // Prefer the downhill bank. On a flat section stagger the two sides.
      const bank=(w.height(x-dz*v,z+dx*v)-w.height(x+dz*v,z-dx*v))>.09?-v:v
      iron('grate',x-dz*bank,z+dx*bank,angle,seed,r.id)
      if(n%2===0||Math.abs(slope)<.045)iron('lid',x-dz*side*.62,z+dx*side*.62,angle,seed,r.id)
    }
  }
  for(const d of c.walks){
    if(!d.to||d.source==='plan')continue
    const [x,z]=d.to,{edge:e,d:gap}=w.street(x,z,false,true)
    if(!e||gap>.5||e.r.type!=='service'||e.r.w>=5.4||finishFor(e.r)!=='asphalt')continue
    const seed=Math.abs(Math.round(d.p[0]*271+d.p[1]*157))
    const angle=Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0])
    if(seed%3===0)iron('lid',x-.51*Math.sin(angle),z+.51*Math.cos(angle),angle,seed,e.r.id)
    const len=distance(d.p,d.to)
    if(len<8.6||seed%3!==1||Math.hypot(x,z+145)<95)continue
    const u=(x-d.p[0])/len,v=(z-d.p[1])/len
    // The long axis parallels the entrance walk. Reserve a clear strip for
    // people and the full bench length, not just the midpoint of its seat.
    for(const sign of [1,-1]){
      const px=d.p[0]+u*4.44-sign*v*2.14,pz=d.p[1]+v*4.44+sign*u*2.14
      if(!clear(px,pz,1.5)||c.walks.some(o=>o.to&&distance([px,pz],nearest(px,pz,o.p,o.to))<2.04))continue
      if(c.edges.some(o=>distance([px,pz],nearest(px,pz,o.a,o.b))<o.r.w/2+1.65))continue
      if(c.areas.some(o=>excluded.has(o.type)&&inArea(px,pz,o)))continue
      if(c.covers.some(o=>distance([px,pz],o.p[0])<4)||c.items.some(o=>distance([px,pz],o.p)<4))continue
      if(c.gardens?.some(([a,b])=>Math.hypot(px-a,pz-b)<1.66))continue
      if(Math.abs(w.height(px+u,pz+v)-w.height(px-u,pz-v))>.13)continue
      list.push({kind:'seat',x:px,z:pz,angle:Math.atan2(v,u)+(sign>0?Math.PI:0),seed})
      break
    }
  }
  // A path may span several pages. Sample from its original start and
  // reserve the whole seat outside the effective walking width.
  const exitWalks=exitSegments(w)
  for(const {a,b,r,len,total,start} of c.edges){
    if(!['footway','pedestrian'].includes(r.type)||r.bridge||r.footway==='crossing'||len<2||total<24)continue
    const short=total<35
    if(short&&(r.type!=='footway'||r.footway||r.w>2.5))continue
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    // Keep the established spacing on long walks. On a short residential
    // link use one midpoint measured along the whole way, never per segment.
    const trim=trimmedWalk.get(r)??0
    const step=short?total:48+r.id%21,phase=short?total/2:12+r.id%16-trim
    // A shortened first station may lie behind the new head of the path.
    for(let n=trim&&start===0?0:Math.max(0,Math.ceil((start-phase)/step));phase+n*step<Math.min(total-7,start+len);n++){
      const t=trim&&n===0?Math.max(4,phase)-start:phase+n*step-start
      if(trim&&(t<0||t>=len))continue
      const seed=r.id<0?-r.id+n*31:r.id+n,px=a[0]+u*t,pz=a[1]+v*t
      const residential=c.walls.some(b=>b.type==='apartments'&&b.p.some((q,i)=>
        distance([px,pz],nearest(px,pz,q,b.p[(i+1)%b.p.length]))<22))
      if(short&&!residential)continue
      if(isParkWalk(px,pz)||oakClear(px,pz)||Math.hypot(px,pz+145)<145||nearBalka(px,pz,120)||
        c.areas.some(o=>(o.type==='park'||o.type==='wood')&&inArea(px,pz,o)))continue
      // A bend can bring the same way back across its own row. Prefer the
      // opposite bank, then try a deeper setback or slide away from the bend.
      const first=seed%2?1:-1
      let retry=0
      for(let i=0;i<4;i++){
        if(i>=2&&!retry)break
        const sign=i===0?first:i===1?-first:retry
        const shift=i===3?(t<len/2?2:-2):0
        if(shift&&Math.min(t+shift,len-t-shift)<1.3)continue
        const d=sign*(r.w/2+1.15+(i===2?1.5:0))
        const x=px-d*v+shift*u,z=pz+d*u+shift*v
        // Don't retry the other bank from another tile. Otherwise the
        // same path station can have two owners at a page boundary.
        if(!owns(x,z)){
          if(!retry)break
          continue
        }
        if(short&&(Math.min(t,len-t)<1.3||
          c.edges.some(e=>e.r===r&&distance([x,z],nearest(x,z,e.a,e.b))<r.w/2+1.14)||
          Math.max(Math.abs(x-(c.i+.5)*size),Math.abs(z-(c.j+.5)*size))>size/2-5||
          list.some(f=>f.kind==='seat'&&Math.hypot(f.x-x,f.z-z)<10)||
          c.parked.some(o=>Math.hypot(o.x-x,o.z-z)<4.4)))continue
        if(nearStem(w,x,z,1.68)||!clear(x,z,1.58)||c.items.some(o=>distance([x,z],o.p)<5)||
          c.walks.some(o=>o.to&&distance([x,z],nearest(x,z,o.p,o.to))<2.4)||
          c.areas.some(o=>(excluded.has(o.type)||o.type==='park'||o.type==='wood')&&inArea(x,z,o))||
          exitWalks.some(([a,b])=>distance([x,z],nearest(x,z,a,b))<2.4)||
          c.covers.some(o=>distance([x,z],o.p[0])<5)||c.gardens?.some(([a,b])=>Math.hypot(x-a,z-b)<1.9)||
          c.edges.some(e=>e.r!==r&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+2.1)||
          Math.abs(w.height(x+u,z+v)-w.height(x-u,z-v))>.14)continue
        // Between a house and a walk the seat has its back to the house (#194).
        // The far bank would look at the windows, so it stays empty.
        const angle=Math.atan2(v,u)+(sign>0?Math.PI:0)
        if(facesHouse((a,b,r)=>w.wall(a,b,r,undefined,false,undefined,false),x,z,-angle))continue
        // Only a segment within 1.4 m can reach the walker at a bench
        // end (.78 m offset, .285 m seat radius, .32 m walker radius).
        if(!short&&r.p.length>2&&c.edges.some(e=>e.r===r&&e.start!==start&&within(x,z,e.a,e.b,1.4)&&
          seatBlocks([x,z],-angle,2).some(([bx,bz,radius])=>within(bx,bz,e.a,e.b,radius+.32)))){
          if(i<2&&!retry)retry=sign
          continue
        }
        list.push({kind:'seat',x,z,yardWalk:residential?r.id:undefined,angle,seed})
        break
      }
    }
  }
  cache.set(c,list)
  return list
}

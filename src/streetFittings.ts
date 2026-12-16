import {distance,nearest,inArea,isDrive,isRail,size,type Cell,type World} from './geography.ts'
import {inCrossing} from './crossings.ts'
import {finishFor} from './roadFinish.ts'
import {tramAt} from './tramPlan.ts'

export interface Fitting {
  kind:'grate'|'lid'|'seat'|'block'
  x:number;z:number;angle:number;seed:number
}

// OSM barrier=block already tagged in the period snapshot. Keep these
// independent of inferred drainage and yard dressing, including at far LOD.
const blocks:readonly [number,number,number][]=[
  [1351251736,-266.03,-905.46],[1782518473,4896.08,2630.13],[4244201256,-201.17,1315.26]
]
const streets=new Set(['primary','secondary','tertiary','residential','unclassified'])
const excluded=new Set(['parking','pitch','playground','pedestrian','sand','water','flowerbed'])
const cache=new WeakMap<Cell,Fitting[]>()
export function streetFittings(w:World,c:Cell){
  const cached=cache.get(c)
  if(cached)return cached
  const list:Fitting[]=[]
  const owns=(x:number,z:number)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  for(const [seed,x,z] of blocks){
    if(!owns(x,z))continue
    const {edge:e,d}=w.street(x,z,false,true)
    if(e&&d<1)list.push({kind:'block',x,z,seed,angle:Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0])+Math.PI/2})
  }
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
  cache.set(c,list)
  return list
}

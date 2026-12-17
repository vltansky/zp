import {distance,nearest,inArea,size,type Cell,type World} from './geography.ts'
import {nearStem} from './stemClearance.ts'
import {streetFittings} from './streetFittings.ts'
import {finishFor} from './roadFinish.ts'
import type {Point} from './types.ts'

type YardSite={x:number;z:number;angle:number;seed:number;kind:'line'|'bins'}

// Yard furniture and each nearby entrance query the same immutable page.
// Reuse its occupied footprints until the world releases the cell.
const cache=new WeakMap<Cell,YardSite[]>()

// The same entrance is indexed in several cells. Keep the entire footprint
// on one page so two streamed neighbours never own the same blockers.
export function yardPlan(w:World,c:Cell){
  const saved=cache.get(c)
  if(saved)return saved
  const result:YardSite[]=[]
  for(const door of c.walks){
    if(!door.to||door.source==='plan')continue
    const [a,b]=door.p,[x,z]=door.to,len=distance(door.p,door.to)
    const seed=Math.abs(Math.round(a*271+b*157))
    if(len<5||seed%4===0)continue
    const {edge,d}=w.street(x,z,false,true)
    if(!edge||edge.r.type!=='service'||edge.r.w>=5.4||d>.5||finishFor(edge.r)!=='asphalt')continue
    const u=(x-a)/len,v=(z-b)/len
    const kind=seed%3===0?'bins':'line'
    const r=kind==='bins'?1.98:2.46
    for(const side of [1,-1]){
      const offset=kind==='bins'?len-edge.r.w/2-r-.48:len*.53
      if(offset<r+.8)continue
      const px=a+offset*u-side*v*(r+1.55),pz=b+offset*v+side*u*(r+1.55)
      const p:Point=[px,pz]
      if(Math.abs(px-(c.i+.5)*size)>size/2-r||Math.abs(pz-(c.j+.5)*size)>size/2-r)continue
      if(w.wall(px,pz,r)||w.wet(px,pz)||nearStem(w,px,pz,r+.25))continue
      if(c.edges.some(e=>distance(p,nearest(px,pz,e.a,e.b))<e.r.w/2+r+.15))continue
      if(c.walks.some(o=>o.to&&distance(p,nearest(px,pz,o.p,o.to))<r+1.05))continue
      if(c.covers.some(o=>distance(p,o.p[0])<r+5)||c.items.some(o=>distance(p,o.p)<r+.7))continue
      if(c.areas.some(o=>['parking','pitch','playground','water','flowerbed','pedestrian'].includes(o.type)&&inArea(px,pz,o)))continue
      if(c.parked.some(o=>Math.hypot(o.x-px,o.z-pz)<r+2.8)||c.gardens?.some(([a,b])=>Math.hypot(px-a,pz-b)<r+.4))continue
      if([...streetFittings(w,c),...result].some(o=>Math.hypot(o.x-px,o.z-pz)<r+2.6))continue
      const angle=Math.atan2(v,u)-(kind==='bins'?Math.PI/2:0)
      if(Math.abs(w.height(px+r,pz)-w.height(px-r,pz))+Math.abs(w.height(px,pz+r)-w.height(px,pz-r))>.25)continue
      result.push({kind,x:px,z:pz,angle,seed})
      break
    }
  }
  cache.set(c,result)
  return result
}

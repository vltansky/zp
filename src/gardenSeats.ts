import {centreClear} from './centre/plan.ts'
import {railClear} from './childRail/plan.ts'
import {insideGardenBed} from './civicGardenPlan.ts'
import {distance,inArea,nearest,size,type Cell,type World} from './geography.ts'
import {nearStem} from './stemClearance.ts'
import {inCrossing} from './crossings.ts'
import {offset} from './benchPlan.ts'
import type {Point} from './types.ts'

interface Fixture {kind:string;x:number;z:number;a:number;seed:number}
interface RowSeat extends Fixture {kind:'seat';row:true;landing:boolean}
const exclude=new Set(['water','parking','playground','pitch','sand','flowerbed'])

// The restored Pioneers garden has closely spaced rows along the walks.
// Elsewhere use only the long perimeter of a paved area within a public park.
export function gardenSeats(w:World,c:Cell,existing:Fixture[]){
  const parks=c.areas.filter(a=>a.type==='park')
  const result:RowSeat[]=[]
  if(!parks.length)return result
  const paved=c.areas.filter(a=>a.type==='pedestrian'||a.type==='square')
  const pioneers=parks.find(a=>inArea(5496,4424,a))
  const attempt=(x:number,z:number,a:number,dense:boolean)=>{
    if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)return
    if(insideGardenBed(x,z)||centreClear(x,z)||railClear(x,z))return
    if(!parks.some(o=>inArea(x,z,o)))return
    const p:Point=[x,z]
    const clear=(f:Fixture)=>Math.hypot(x-f.x,z-f.z)>(f.kind==='seat'?2.8:2.5)
    if(!existing.every(clear)||!result.every(clear)||nearStem(w,x,z,2.1))return
    if(c.items.some(o=>distance(o.p,p)<(o.type==='fountain'?24:o.type==='monument'?6:4)))return
    if(c.crossings.some(o=>inCrossing(o,x,z,5))||c.covers.some(o=>distance(o.p[0],p)<4))return
    if(c.walks.some(o=>o.to&&distance(p,nearest(x,z,o.p,o.to))<3))return
    if(w.city.places.some(o=>distance(p,nearest(x,z,o.p,o.target))<4))return
    for(const d of [-1.3,0,1.3]){
      const q=offset(p,a,d)
      if(w.wall(...q,.8)||w.wet(...q)||Math.abs(w.height(...q)-w.height(x,z))>.13)return
      if(c.areas.some(o=>exclude.has(o.type)&&inArea(...q,o)))return
      if(c.edges.some(e=>distance(q,nearest(...q,e.a,e.b))<e.r.w/2+.66))return
    }
    const landing=!paved.some(o=>inArea(x,z,o))
    if(landing&&!dense)return
    if(landing&&[-1.3,0,1.3].some(d=>{
      const q=offset(p,a,d)
      return w.wall(q[0]+Math.sin(a)*1.03,q[1]+Math.cos(a)*1.03,.2)||w.wet(q[0]+Math.sin(a)*1.03,q[1]+Math.cos(a)*1.03)
    }))return
    result.push({kind:'seat',row:true,x,z,a,landing,seed:Math.abs(Math.round(x*313+z*163))})
  }
  for(const area of paved)for(const [i,p] of area.p.entries()){
    const q=area.p[(i+1)%area.p.length],l=distance(p,q)
    if(l<14)continue
    const dx=(q[0]-p[0])/l,dz=(q[1]-p[1])/l
    // Probe both normals rather than assuming a polygon winding.
    // Keep diagonal approaches to large plaza corners clear at both
    // ends, independent of which direction the polygon was surveyed.
    const setback=l>=50?8:4
    for(let d=setback;d<l-setback;d+=pioneers?5.5:19){
      for(const sign of [-1,1]){
        const x=p[0]+dx*d-dz*sign*1.15,z=p[1]+dz*d+dx*sign*1.15
        if(inArea(x,z,area)&&inArea(x-dz*sign*3,z+dx*sign*3,area))
          attempt(x,z,Math.atan2(-dz,dx)+(sign<0?Math.PI:0),false)
      }
    }
  }
  if(pioneers)for(const {r,a,b,len} of c.edges){
    if(r.type!=='footway'||r.footway==='crossing'||len<13)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    for(let d=5;d<len-4;d+=12)for(const sign of [r.id%2?1:-1]){
      const side=sign*(r.w/2+1.03)
      const x=a[0]+dx*d-dz*side,z=a[1]+dz*d+dx*side
      if(inArea(x,z,pioneers))attempt(x,z,Math.atan2(-dz,dx)+(sign>0?Math.PI:0),true)
    }
  }
  return result
}

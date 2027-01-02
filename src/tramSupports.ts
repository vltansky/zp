import {inside,isDrive,type Edge,type World} from './geography.ts'
import {damName} from './damba.ts'
import {lampSite} from './trolleySupports.ts'
import type {Batch} from './street.ts'

type Joint=[x:number,y:number,z:number]
type Hanger={at:Joint;top:number}
export interface TramTie {name:string;a:Joint;b:Joint;hangers:Hanger[]}
interface Lamp {x:number;z:number;nx:number;nz:number;used?:boolean}

// The visual pass and the traction planner must agree exactly about where
// a standard stands. These offsets are estimates, never extra colliders.
export function* roadsideLights({a,b,r,start,len}:Edge):Generator<Lamp>{
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,o=r.w/2+2.3
  for(let d=Math.ceil(start/39)*39;d<start+len;d+=39){
    let x=a[0]+dx*(d-start)-dz*o,z=a[1]+dz*(d-start)+dx*o
    // Cars use the whole open lot, so its lights stand just past the edge.
    // Cells see a road up to 20 m away: a farther post would not be drawn,
    // so one that cannot reach the edge is left out.
    if(r.open){
      for(let k=0;k<14&&inside(x,z,r.open);k+=.5){x-=dz*.5;z+=dx*.5}
      if(inside(x,z,r.open))continue
    }
    if((r.id===31960621||r.id===36577543)&&Math.hypot(x,z+156)<138)continue
    yield {x,z,nx:dz,nz:-dx}
  }
  if(!r.bothLit||r.open)return
  for(let d=Math.ceil((start-19.5)/39)*39+19.5;d<start+len;d+=39)
    yield {x:a[0]+dx*(d-start)+dz*o,z:a[1]+dz*(d-start)-dx*o,nx:-dz,nz:dx}
}

function match(w:World,name:string,l:Lamp,r:Lamp){
  const dx=r.x-l.x,dz=r.z-l.z,len=Math.hypot(dx,dz)
  if(len>34||len<7||(dx*l.nx+dz*l.nz)<.78*len||(dx*r.nx+dz*r.nz)>-.78*len)return
  const x=l.x+dx*.5,z=l.z+dz*.5
  const a:Joint=[l.x,w.ground(l.x,l.z)+6.99,l.z],b:Joint=[r.x,w.ground(r.x,r.z)+6.99,r.z]
  if(Math.abs(a[1]-b[1])>1.2||w.wall(x,z,.35))return
  const hits:{t:number;at:Joint;top:number}[]=[]
  for(const e of w.near(x,z).edges){
    if(e.r.tramPower!=='contact_line'||e.r.bridge||e.r.yard)continue
    const ux=e.b[0]-e.a[0],uz=e.b[1]-e.a[1],det=dx*uz-dz*ux
    if(Math.abs(det)<.73*len*e.len)continue
    const rx=e.a[0]-l.x,rz=e.a[1]-l.z,t=(rx*uz-rz*ux)/det,u=(rx*dz-rz*dx)/det
    if(t<.1||t>.9||u<0||u>=1)continue
    // Reuse the sampled wire chords, rather than ground at the intersection.
    const n=Math.ceil(e.len/6),j=Math.floor(n*u),f=n*u-j
    const h=(k:number)=>w.height(e.a[0]+ux*k/n,e.a[1]+uz*k/n)
    const y=6.2+h(j)*(1-f)+h(j+1)*f,top=a[1]+t*(b[1]-a[1])-.88*t*(1-t)
    if(top-y<.23||top-y>1.32)return
    hits.push({t,at:[l.x+t*dx,y,l.z+t*dz],top})
  }
  if(!hits.length||hits.length>2)return
  hits.sort((p,q)=>p.t-q.t)
  if(hits.length===2&&(hits[1].t-hits[0].t)*len<1.5)return
  return {name,a,b,hangers:hits}
}

export function linkTrams(w:World,tracks:Edge[]){
  const roads=new Set<Edge>()
  for(const e of tracks){
    if(e.r.tramPower!=='contact_line'||e.r.bridge||e.r.yard)continue
    const n=Math.ceil(e.len/28)
    for(let j=0;j<=n;j++){
      const p=w.near(e.a[0]+(e.b[0]-e.a[0])*j/n,e.a[1]+(e.b[1]-e.a[1])*j/n)
      for(const o of p.edges)if(o.r.name&&o.r.name!==damName&&o.r.oneway&&isDrive(o.r)&&o.r.w>=5.5&&!o.r.bridge&&!o.wires)roads.add(o)
    }
  }
  const byStreet=new Map<string,Lamp[]>()
  for(const edge of roads){
    const name=edge.r.name!
    if(!byStreet.has(name))byStreet.set(name,[])
    const lamps=byStreet.get(name)!
    for(const l of roadsideLights(edge)){
      if(!lampSite(w,l.x,l.z))continue
      for(const r of lamps){
        if(r.used||l.nx*r.nx+l.nz*r.nz>-.95)continue
        const span=match(w,name,l,r)
        if(!span)continue
        l.used=r.used=true
        const home=w.near((l.x+r.x)/2,(l.z+r.z)/2)
        home.tramTies??=[]
        home.tramTies.push(span)
        break
      }
      lamps.push(l)
    }
  }
}

export function drawTramTies(batch:Batch,spans:TramTie[],lod:number){
  for(const {a,b,hangers} of spans){
    let last=a
    for(const {at,top} of hangers){
      const [x,y,z]=at
      batch.rod(...last,x,top,z,.024,0x444441)
      batch.rod(...at,x,top,z,.021,0x3a3936)
      if(lod===0){
        batch.block(x,y+.065,z,.119,.105,.105,0x514637)
        batch.block(x,top,z,.137,.098,.108,0x4a4540)
      }
      last=[x,top,z]
    }
    batch.rod(...last,...b,.024,0x444441)
  }
}

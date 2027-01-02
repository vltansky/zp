import {distance,inArea,isDrive,isRail,kerbless,key,nearest,size,type Cell,type Edge,type World} from './geography.ts'
import {closeRoads} from './paths.ts'
import {looseRoad} from './roadFinish.ts'
import {walls} from './storefronts.ts'
import {decodeCrowns} from './treeSurvey.ts'
import type {Area,Building,Point} from './types.ts'

export interface Front {p:[Point,Point,Point,Point]}
type Side={a:Point;b:Point;len:number;reach:[street:number,lane:number];ext:number}
const plain=new Set(['house','detached','semidetached_house','bungalow','garage','garages','shed','industrial','warehouse','service',
  'greenhouse','roof','collapsed','ruins','construction','hut','farm','barn'])
const soft=new Set(['water','parking','pitch','grass','flowerbed','forest','wood','park','sand','playground'])
const streets=new Set(['trunk','primary','secondary','tertiary'])
const squares=new Set(['pedestrian','square'])
/** Farthest wall a pavement may run up to, metres from the kerb. */
export const longest=12
/** A wide pavement keeps one planted strip, clear of the kerb walk and the wall walk. */
const verge={from:2.8,wide:2.4}
const step=3,corner=5.5,ring=90

const bounds=(p:Point[])=>{
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  for(const [x,z] of p){l=Math.min(l,x);t=Math.min(t,z);r=Math.max(r,x);b=Math.max(b,z)}
  return [l,t,r,b]
}
const footprint=(p:Point[])=>Math.abs(p.reduce((s,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return s+x*v-u*z},0))/2
const sizes=new WeakMap<Building,number>()
/** Footprint of a public or shared block, zero for a private or work plot. */
export function plot(b:Building){
  let s=sizes.get(b)
  if(s===undefined)sizes.set(b,s=plain.has(b.type)?0:footprint(b.p))
  return s>=150?s:0
}

const reaches=new WeakMap<Building,Side['reach']|null>()
/** A perimeter block meets the pavement. A slab in an estate keeps its lawn,
 * and so does a house in a private street. */
function reachOf(w:World,b:Building){
  const known=reaches.get(b)
  if(known!==undefined)return known
  let covered=0
  if(plot(b)){
    const [l,t,r,o]=bounds(b.p),x=(l+r)/2,z=(t+o)/2,seen=new Set<Building>()
    for(let i=Math.floor((x-ring)/size);i<=(x+ring)/size;i++)for(let j=Math.floor((z-ring)/size);j<=(z+ring)/size;j++)
      for(const n of w.cells.get(key(i,j))?.walls??[]){
        if(seen.has(n))continue
        seen.add(n)
        const [a,c,d,e]=bounds(n.p)
        if(Math.hypot((a+d)/2-x,(c+e)/2-z)<ring)covered+=plot(n)
      }
  }
  const share=covered/(Math.PI*ring*ring)
  const reach:Side['reach']|null=!plot(b)?null:[share>.14?longest:share>.09?6.5:3.6,share>.24?10.5:share>.17?5:3.6]
  reaches.set(b,reach)
  return reach
}

const sides=new WeakMap<Cell,Side[]>()
function sidesOf(w:World,c:Cell){
  const known=sides.get(c)
  if(known)return known
  const result:Side[]=[]
  for(const b of c.walls){
    const reach=reachOf(w,b)
    if(reach)for(const {a,end,length} of walls(b))if(length>3)result.push({a,b:end,len:length,reach,ext:corner})
  }
  for(const s of c.areas)if(squares.has(s.type)&&!s.use)for(const [i,a] of s.p.entries()){
    const b=s.p[(i+1)%s.p.length],len=distance(a,b)
    if(len>3)result.push({a,b,len,reach:[7,7],ext:.5})
  }
  sides.set(c,result)
  return result
}

function blocked(w:World,e:Edge,[x,z]:Point,dx:number,dz:number){
  const c=w.near(x,z)
  if(w.wet(x,z)||c.areas.some((a:Area)=>soft.has(a.type)&&inArea(x,z,a)))return true
  if(c.covers.some(s=>(s.kind==='pitch'||s.kind==='playground')&&inArea(x,z,{type:s.kind,p:s.p})))return true
  return c.edges.some(o=>{
    if(o.r===e.r||o.r.bridge||!isDrive(o.r)&&!isRail(o.r))return false
    // A drive across the strip repaints itself. One along it owns its verge.
    const turn=Math.abs((o.b[0]-o.a[0])*dx+(o.b[1]-o.a[1])*dz)/o.len
    return turn>.5&&distance([x,z],nearest(x,z,o.a,o.b))<o.r.w*.5
  })
}

/** Distance from the kerb at p, along the normal n, to what the pavement meets. */
function gapAt(w:World,e:Edge,p:Point,nx:number,nz:number){
  const dx=nz,dz=-nx,lane=streets.has(e.r.type)?0:1
  let back=Infinity
  for(const c of new Set([0,.5,1].map(k=>w.near(p[0]+nx*longest*k,p[1]+nz*longest*k))))for(const s of sidesOf(w,c)){
    const u=(s.b[0]-s.a[0])/s.len,v=(s.b[1]-s.a[1])/s.len,den=nx*v-nz*u
    if(Math.abs(den)<.9)continue
    const x=s.a[0]-p[0],z=s.a[1]-p[1],along=(x*nz-z*nx)/den,t=(x*v-z*u)/den
    if(along<-s.ext||along>s.len+s.ext||t<.3||t>=back||t>s.reach[lane])continue
    back=t
  }
  if(back>longest)return 0
  for(let t=.6;t<back;t+=1.4)if(blocked(w,e,[p[0]+nx*t,p[1]+nz*t],dx,dz))return 0
  return back
}

const strips=new WeakMap<Edge,Front[]>()
// Every page samples a whole road segment from its own ends, so both sides of
// a page seam paint the same strip.
function segment(w:World,e:Edge):Front[]{
  const known=strips.get(e)
  if(known)return known
  const result:Front[]=[],{a,b,len,r}=e
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,n=Math.ceil(len/step)
  for(const side of [-1,1]){
    const nx=-dz*side,nz=dx*side
    const kerb=(k:number):Point=>[a[0]+dx*len*k/n+nx*r.w*.5,a[1]+dz*len*k/n+nz*r.w*.5]
    let p=kerb(0),gap=gapAt(w,e,p,nx,nz)
    for(let k=1;k<=n;k++){
      const q=kerb(k),next=gapAt(w,e,q,nx,nz)
      if(gap&&next){
        const least=Math.min(gap,next),[s,t]=Math.abs(gap-next)>1.6?[least,least]:[gap,next]
        const from=p,band=(a:number,b:number,c:number)=>result.push({p:[
          [from[0]+nx*a,from[1]+nz*a],[q[0]+nx*a,q[1]+nz*a],[q[0]+nx*c,q[1]+nz*c],[from[0]+nx*b,from[1]+nz*b]]})
        if(least>verge.from+verge.wide+2.4){
          band(0,verge.from,verge.from)
          band(verge.from+verge.wide,s+.25,t+.25)
        }else band(0,s+.25,t+.25)
      }
      p=q;gap=next
    }
  }
  strips.set(e,result)
  return result
}

const pages=new WeakMap<Cell,Front[]>()
/** Paving between the kerb and a close facade or square in a town centre.
 * Estimated from the gap, because the map has no verge there. */
export function townFronts(w:World,c:Cell):Front[]{
  if(!w.city.town)return []
  const known=pages.get(c)
  if(known)return known
  const result:Front[]=[],x=c.i*size,z=c.j*size
  for(const e of c.outerEdges?c.edges.concat(c.outerEdges):c.edges){
    const {r}=e
    if(!isDrive(r)||r.w<=4||r.type==='service'||r.open||r.bridge||kerbless(r)||looseRoad(r)||closeRoads.has(r.id))continue
    for(const f of segment(w,e)){
      const [l,t,o,b]=bounds(f.p)
      if(o>x-3&&l<x+size+3&&b>z-3&&t<z+size+3)result.push(f)
    }
  }
  pages.set(c,result)
  return result
}

export function onTownFront(fronts:Front[],x:number,z:number){
  return fronts.some(({p:[a,b,c,d]})=>inArea(x,z,{type:'pedestrian',p:[a,b,c,d]}))
}

export function paintTownFronts(g:CanvasRenderingContext2D,w:World,c:Cell){
  const fronts=townFronts(w,c)
  if(!fronts.length)return
  g.save()
  g.fillStyle=g.strokeStyle='#0000de'
  // The stroke closes hairlines between neighbours and the wedge on a bend.
  g.lineWidth=.3;g.lineJoin='round'
  g.beginPath()
  for(const {p} of fronts){
    g.moveTo(...p[0])
    for(let i=1;i<4;i++)g.lineTo(...p[i])
    g.closePath()
  }
  g.fill();g.stroke()
  for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++){
    const crowns=w.cells.get(key(i,j))?.crowns
    if(crowns)for(const [x,z] of decodeCrowns(i,j,crowns))if(onTownFront(fronts,x,z)){
      g.fillStyle='#0000ae';g.fillRect(x-.82,z-.82,1.64,1.64)
      g.fillStyle='#330000';g.fillRect(x-.7,z-.7,1.4,1.4)
    }
  }
  g.restore()
}

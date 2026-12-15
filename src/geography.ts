import {detailBlocked,spans,type MapDetail} from './mapDetail.ts'
import {stairGrade} from './culturePlan.ts'
import {grounds} from './footballPlan.ts'
import {damLevel,damGround,damName} from './damba.ts'
import {destination} from './blockLayout.ts'
import {schoolAlignment,courtDrive,alignNeighbour} from './courtPlan.ts'
import {indexShops} from './storefronts.ts'
import {entrances} from './entrances.ts'
import type {Area,Building,City,Item,Point,Road} from './types.ts'
export const size=128
export const key=(i:number,j:number)=>i*65536+j
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export const distance=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1])
export function random(seed:number) {
  // Same tile, same street furniture even after eviction or teleportation.
  let a=(seed|0)^0x92d68ca2
  return ()=>{a^=a<<13;a^=a>>>17;a^=a<<5;return (a>>>0)/4294967296}
}
export function nearest(x:number,z:number,a:Point,b:Point):Point {
  const dx=b[0]-a[0],dz=b[1]-a[1]
  const u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1)
  return [a[0]+dx*u,a[1]+dz*u]
}
export function inside(x:number,z:number,ps:Point[]) {
  let yes=false
  for(let i=0,j=ps.length-1;i<ps.length;j=i++){
    const [ax,az]=ps[i],[bx,bz]=ps[j]
    if((az>z)!=(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
  }
  return yes
}
export function inArea(x:number,z:number,a:Area) {
  return inside(x,z,a.p)&&!a.holes?.some(h=>inside(x,z,h))
}
const isPath=(r:Road)=>['footway','pedestrian','path','cycleway','steps','track','bridleway'].includes(r.type)
export const isRail=(r:Road)=>r.type==='tram'||r.type==='rail'
export const isDrive=(r:Road)=>!isRail(r)&&!isPath(r)
function bounds(ps:Point[]) {
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  for(const [x,z] of ps){l=Math.min(l,x);t=Math.min(t,z);r=Math.max(r,x);b=Math.max(b,z)}
  return [l,t,r,b]
}
export interface Edge {a:Point;b:Point;r:Road;start:number;len:number;total:number}
export type Cell={crowns?:string;details:MapDetail[];covers:MapDetail[];solids:MapDetail[];buildings:Building[];walls:Building[];roads:Road[];edges:Edge[];areas:Area[];items:Item[];i:number;j:number}
export class World {
  cells=new Map<number,Cell>()
  bridges=new Map<Road,[number,number]>()
  treeNodes=new Map<string,[string,number,number|null]>()
  city:City
  approaches:ReturnType<typeof entrances>
  constructor(city:City) {
    if(city.buildings.some(b=>b.id===164372305)&&!city.roads.some(r=>r.id===courtDrive.id)){
      city={...city,places:city.places.map(destination),buildings:city.buildings.map(alignNeighbour),roads:[...city.roads.map(schoolAlignment),courtDrive]}
    }
    this.city=city
    this.approaches=entrances(city.buildings,this.height)
    const visit=(ps:Point[],fn:(cell:Cell)=>void,margin=3)=>{
      const [l,t,r,b]=bounds(ps)
      for(let i=Math.floor((l-margin)/size);i<=(r+margin)/size;i++)
        for(let j=Math.floor((t-margin)/size);j<=(b+margin)/size;j++)fn(this.at(i,j))
    }
    for(const item of city.details??[])for(const d of spans(item)){
      const [l,t,r,b]=bounds(d.p)
      this.near((l+r)/2,(t+b)/2).details.push(d)
      if(['kiosk','playground','pitch','shelter','signal','gate','waste_disposal'].includes(d.kind))
        visit(d.p,c=>c.covers.push(d),9)
      // Collision membership survives mesh eviction and crosses page seams.
      if(['fence','wall','kiosk','shelter'].includes(d.kind))
        visit(d.p,c=>c.solids.push(d),d.kind==='kiosk'?7:4)
    }
    for(const a of city.areas)visit(a.p,c=>c.areas.push(a))
    for(const b of city.buildings){
      const [l,t,r,h]=bounds(b.p)
      this.near((l+r)/2,(t+h)/2).buildings.push(b)
      visit(b.p,c=>c.walls.push(b))
    }
    // Preserve OSM identity separately. Decode estimated crowns only when
    // their owning page streams, not during initial city deserialization.
    for(const [i,j,encoded] of city.trees?.pages??[])this.at(i,j).crowns=encoded
    for(const [x,z,form,id,h] of city.trees?.nodes??[])this.treeNodes.set(x+','+z,[form,id,h])
    for(const o of city.items)this.near(...o.p).items.push(o)
    for(const r of city.roads) {
      const last=r.p[r.p.length-1]
      if(r.bridge)this.bridges.set(r,[this.height(...r.p[0]),this.height(...last)])
      let sum=0
      const total=r.p.reduce((s,p,i)=>i?s+distance(p,r.p[i-1]):0,0)
      const touched=new Set<Cell>()
      for(let i=1;i<r.p.length;i++){
        const a=r.p[i-1],b=r.p[i],len=distance(a,b)
        if(len<.01)continue
        const edge={a,b,r,start:sum,len,total}
        visit([a,b],c=>{c.edges.push(edge);touched.add(c)},Math.max(20,r.w*.6+8));sum+=len
      }
      touched.forEach(c=>c.roads.push(r))
    }
    indexShops(city,p=>this.near(...p).walls,p=>this.street(...p,false,true).d)
  }
  at(i:number,j:number):Cell {
    const k=key(i,j)
    let c=this.cells.get(k)
    if(!c){c={i,j,details:[],covers:[],solids:[],buildings:[],walls:[],roads:[],edges:[],areas:[],items:[]};this.cells.set(k,c)}
    return c
  }
  near(x:number,z:number){return this.at(Math.floor(x/size),Math.floor(z/size))}
  height=(x:number,z:number)=>{
    const {x:x0,z:z0,step,nx,nz,h}=this.city.terrain
    const u=clamp((x-x0)/step,0,nx-1.00001),v=clamp((z-z0)/step,0,nz-1.00001)
    const i=u|0,j=v|0,k=i+j*nx,fx=u-i,fz=v-j
    return grounds(x,z,damLevel(x,z,(h[k]*(1-fx)+h[k+1]*fx)*(1-fz)+(h[k+nx]*(1-fx)+h[k+nx+1]*fx)*fz))
  }
  deck(e:Edge,t:number){
    const [a,b]=this.bridges.get(e.r)!
    return a+(b-a)*(e.start+e.len*t)/e.total
  }
  ground=(x:number,z:number,previous?:number)=>{
    let y=stairGrade(x,z,this.height(x,z),this.height)
    for(const a of this.approaches)y=a.ground(x,z,y)
    // A nearest-point radius makes a rounded cap several metres beyond a deck.
    // Blend at the actual abutment, keeping the centre of the deck full height.
    if(x>2730&&x<3190&&z>1640&&z<2020)y=damGround(x,z,y,previous)
    const base=y
    for(const e of this.near(x,z).edges)if(e.r.bridge&&e.r.name!==damName&&isDrive(e.r)&&e.len>0){
      const dx=x-e.a[0],dz=z-e.a[1],u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
      const along=dx*u+dz*v,side=Math.abs(dx*v-dz*u)
      const outside=Math.max(0,-along,along-e.len,side-e.r.w/2-1.65)
      if(outside>=2.5)continue
      const t=outside/2.5,weight=1-t*t*(3-2*t)
      const deck=this.deck(e,clamp(along/e.len,0,1))+.15
      y=Math.max(y,base+(deck-base)*weight)
    }
    return y
  }
  street(x:number,z:number,named=false,drive=false){
    let best:Edge|undefined,d=Infinity,q:Point=[x,z]
    for(const e of this.near(x,z).edges){
      if((named&&!e.r.name)||(drive&&!isDrive(e.r)))continue
      const p=nearest(x,z,e.a,e.b),dd=distance(p,[x,z])
      if(dd<d){best=e;d=dd;q=p}
    }
    return {edge:best,d,q}
  }
  wet(x:number,z:number) {
    const c=this.near(x,z)
    return c.areas.some(a=>a.type==='water'&&inArea(x,z,a))&&!c.edges.some(e=>e.r.bridge&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+1.5)
  }
  wall(x:number,z:number,radius:number) {
    const [l,t,r,b]=this.city.bounds
    if(x<l+1||x>r-1||z<t+1||z>b-1)return true
    for(const a of this.approaches)if(a.blocked(x,z,radius))return true
    const cell=this.near(x,z)
    for(const item of cell.solids)if(detailBlocked(item,x,z,radius))return true
    for(const w of cell.walls){
      if(inside(x,z,w.p))return true
      for(let i=0,j=w.p.length-1;i<w.p.length;j=i++){
        const a=w.p[i],b=w.p[j]
        if(x<Math.min(a[0],b[0])-radius||x>Math.max(a[0],b[0])+radius||z<Math.min(a[1],b[1])-radius||z>Math.max(a[1],b[1])+radius)continue
        if(distance(nearest(x,z,a,b),[x,z])<radius)return true
      }
    }
    return false
  }
}

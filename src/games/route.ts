import {distance,isDrive,nearest,type Edge,type World} from '../geography.ts'
import type {Point,Road} from '../types.ts'

// Driving directions over the mapped roads. Signs and turn bans are not in
// the data, so this respects one-way streets only.
type Link={to:string;p:Point;cost:number}
type Net=Map<string,Link[]>
const nets=new WeakMap<World,Net>()
const key=(p:Point)=>p[0]+','+p[1]
// Yards and lanes are slower and full of parked cars. The factor keeps the
// line on streets unless the short cut really is short.
const factor=(r:Road)=>r.type==='service'?1.9:r.type==='living_street'?1.6:r.type==='residential'||r.type==='unclassified'?1.2:1

function net(world:World){
  const known=nets.get(world)
  if(known)return known
  const out:Net=new Map()
  const add=(r:Road,a:Point,b:Point)=>{
    const k=key(a),list=out.get(k),link={to:key(b),p:b,cost:distance(a,b)*factor(r)}
    if(list)list.push(link);else out.set(k,[link])
  }
  for(const r of world.city.roads)if(isDrive(r))for(let i=1;i<r.p.length;i++){
    add(r,r.p[i-1],r.p[i])
    if(!r.oneway)add(r,r.p[i],r.p[i-1])
  }
  nets.set(world,out)
  return out
}

// Yards and service stubs may touch the network only on paper. Offer the
// nearest few carriageways and let the search pay for the walk to each.
const offers=8,detour=5
interface Offer{edge:Edge;q:Point;cost:number}
function join(world:World,[x,z]:Point,slack:number):Offer[]{
  const found=new Map<Edge,Offer>()
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const edge of world.near(x+i*128,z+j*128).edges){
    if(!isDrive(edge.r)||found.has(edge))continue
    const q=nearest(x,z,edge.a,edge.b)
    found.set(edge,{edge,q,cost:distance(q,[x,z])*detour})
  }
  const all=[...found.values()].sort((a,b)=>a.cost-b.cost).slice(0,offers)
  return all.filter(o=>o.cost<=all[0].cost+slack*detour)
}

// Binary heap of [cost, node]. The whole city has about 20,000 nodes.
function push(h:[number,string][],item:[number,string]){
  let i=h.length
  h.push(item)
  while(i){
    const p=(i-1)>>1
    if(h[p][0]<=h[i][0])return
    const t=h[p];h[p]=h[i];h[i]=t;i=p
  }
}
function pop(h:[number,string][]){
  const top=h[0],last=h.pop()!
  if(h.length){
    h[0]=last
    for(let i=0;;){
      const l=2*i+1,r=l+1
      let m=i
      if(l<h.length&&h[l][0]<h[m][0])m=l
      if(r<h.length&&h[r][0]<h[m][0])m=r
      if(m===i)break
      const t=h[m];h[m]=h[i];h[i]=t;i=m
    }
  }
  return top
}

// A car stands on one particular carriageway. Only when that one leads
// nowhere may the line begin or end on a neighbour.
export const route=(world:World,from:Point,to:Point)=>search(world,from,to,2)??search(world,from,to,Infinity)

function search(world:World,from:Point,to:Point,slack:number):Point[]|undefined{
  const a=join(world,from,slack),b=join(world,to,slack)
  if(!a.length||!b.length)return
  if(a[0].edge===b[0].edge){
    const {edge,q}=a[0],p=b[0].q
    if(!edge.r.oneway||distance(edge.a,q)<=distance(edge.a,p))return [q,p,to]
  }
  const links=net(world),cost=new Map<string,number>(),back=new Map<string,string>(),at=new Map<string,Point>(),heap:[number,string][]=[]
  const reach=(k:string,p:Point,c:number,via?:string)=>{
    if(c>=(cost.get(k)??Infinity))return
    cost.set(k,c);at.set(k,p)
    if(via)back.set(k,via);else back.delete(k)
    push(heap,[c,k])
  }
  const first=new Map<string,Point>(),ends=new Map<string,{cost:number;q:Point}>()
  for(const {edge:{a:u,b:v,r},q,cost:c} of a)for(const p of r.oneway?[v]:[v,u]){
    const k=key(p),n=c+distance(q,p)*factor(r)
    if(n<(cost.get(k)??Infinity)){first.set(k,q);reach(k,p,n)}
  }
  // The destination edge may only be entered in its legal direction.
  for(const {edge:{a:u,b:v,r},q,cost:c} of b)for(const p of r.oneway?[u]:[u,v]){
    const k=key(p),n=c+distance(q,p)*factor(r)
    if(n<(ends.get(k)?.cost??Infinity))ends.set(k,{cost:n,q})
  }
  let best=Infinity,last=''
  while(heap.length){
    const [c,k]=pop(heap)
    if(c>=best)break
    if(c>cost.get(k)!)continue
    const tail=ends.get(k)
    if(tail&&c+tail.cost<best){best=c+tail.cost;last=k}
    for(const l of links.get(k)??[])reach(l.to,l.p,c+l.cost,k)
  }
  if(!last)return
  const end=ends.get(last)!.q,path=[end]
  if(distance(end,to)>.5)path.unshift(to)
  let root=last
  for(let k:string|undefined=last;k;k=back.get(k)){path.push(at.get(k)!);root=k}
  path.push(first.get(root)!)
  return path.reverse()
}
export const length=(p:Point[])=>p.reduce((s,q,i)=>i?s+distance(q,p[i-1]):0,0)

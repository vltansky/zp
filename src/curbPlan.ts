import {fair,fairStalls,flowerStalls,market} from './centre/plan.ts'
import {bazaars} from './bazaarGrounds.ts'
import {hash} from './bazaarPlan.ts'
import {bustle} from './bustle.ts'
import {inCrossing} from './crossings.ts'
import {footPaths,type FootEdge} from './footPaths.ts'
import {distance,isDrive,isRail,key,nearest,size,type Cell,type World} from './geography.ts'
import {kioskHash} from './kioskTypes.ts'
import {frame,kioskSize,type MapDetail} from './mapDetail.ts'
import {nearStem} from './stemClearance.ts'
import type {Point} from './types.ts'

// Unlicensed pavement trade («стихійна торгівля») around the markets and at
// some stops: a folding table or a row of crates with a seller behind it.
// Which stops have one, the goods and the exact spots are generated, not
// surveyed. See docs/places/curb-trade.md.
type Goods='vegetables'|'fruit'|'melons'|'flowers'|'dairy'|'seeds'|'household'
export interface CurbStall {x:number;z:number;angle:number;goods:Goods;seed:number;
  // Set while drawing when a lamp or a sign already stands here.
  taken?:boolean}
// Somebody who stays at a spot: a seller or a customer. `heading` is the
// walking direction angle of footPaths.ts, atan2(dx,dz).
export interface Post {x:number;z:number;heading:number;seed:number;edge:FootEdge;stall?:CurbStall;named?:true}
export interface CurbTrade {stalls:CurbStall[];posts:Post[]}

export const stallSize={width:1.5,depth:.62}
const marketGoods:Goods[]=['vegetables','fruit','melons','flowers','dairy','vegetables','household','seeds']
const stopGoods:Goods[]=['seeds','flowers','fruit','vegetables']

const plans=new WeakMap<World,Map<string,CurbTrade>>()
const byCell=new WeakMap<Cell,CurbTrade>()

// Every static thing that needs the ground here. Trees and lamps that
// appear only while a page is drawn are tested again by curbTrade.ts.
function vacant(w:World,x:number,z:number,r:number,paths:readonly FootEdge[]){
  if(w.wall(x,z,r)||w.wet(x,z)||nearStem(w,x,z,r+.35))return false
  const c=w.near(x,z)
  for(const e of c.edges){
    if(e.r.bridge)return false
    if((isDrive(e.r)||isRail(e.r))&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+r+.45)return false
  }
  for(const d of c.covers){
    const clear=d.kind==='kiosk'?kioskSize(d).width/2+1.5:d.kind==='bus_stop'||d.kind==='shelter'?4.6:1.9
    if(d.p.some(p=>distance([x,z],p)<clear+r))return false
  }
  if(c.items.some(i=>i.type!=='shop'&&distance(i.p,[x,z])<2+r))return false
  if(c.crossings.some(k=>inCrossing(k,x,z,3.2)))return false
  const y=w.ground(x,z)
  if([[r,0],[-r,0],[0,r],[0,-r]].some(([a,b])=>Math.abs(w.ground(x+a,z+b)-y)>.09))return false
  return paths.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>Math.min(1,e.r.w/2)+.36+Math.min(r,.32))
}

function row(w:World,at:Point,reach:number,count:number,seed:number,goods:readonly Goods[],avoid?:(x:number,z:number)=>boolean):CurbTrade{
  const paths=footPaths(w,at,reach),spots:{x:number;z:number;angle:number;heading:number;edge:FootEdge;score:number}[]=[]
  for(const [i,edge] of paths.entries()){
    if(edge.len<5||edge.source==='market'||edge.source==='subway'||edge.source==='courtyard'||edge.r.type==='path')continue
    const u=(edge.b[0]-edge.a[0])/edge.len,v=(edge.b[1]-edge.a[1])/edge.len
    for(const side of [-1,1]){
      const score=hash(seed+i*31+side)
      for(let s=1.6;s<edge.len-1.6;s+=2.05){
        const off=side*(Math.min(1,edge.r.w/2)+.42+stallSize.depth/2)
        const x=edge.a[0]+u*s-v*off,z=edge.a[1]+v*s+u*off
        if(distance([x,z],at)>reach||avoid?.(x,z)||!vacant(w,x,z,.7,paths))continue
        // The seller faces the path across the goods.
        spots.push({x,z,edge,angle:Math.atan2(v,u)+(side>0?Math.PI:0),heading:Math.atan2(v*side,-u*side),score:score+s*.0004})
      }
    }
  }
  // Traders stand side by side: whole edges are ranked, then their stations.
  spots.sort((a,b)=>a.score-b.score)
  const out:CurbTrade={stalls:[],posts:[]}
  for(const p of spots){
    if(out.stalls.length>=count)break
    if(out.stalls.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<1.95))continue
    const n=hash(seed+out.stalls.length*977),mark=Math.floor(n*0x7fffffff)
    const back=stallSize.depth/2+.42,x=p.x-Math.sin(p.heading)*back,z=p.z-Math.cos(p.heading)*back
    if(w.wall(x,z,.34)||w.wet(x,z)||nearStem(w,x,z,.6))continue
    const stall:CurbStall={x:p.x,z:p.z,angle:p.angle,goods:goods[Math.floor(n*997)%goods.length],seed:mark}
    out.stalls.push(stall)
    out.posts.push({x,z,heading:p.heading,seed:mark^0x2f6b,edge:p.edge,stall})
  }
  return out
}

// Two markets with a known place: the flower stalls on Зайцева and the weekend
// market by the circus. The exact tables and goods are estimated.
const planned:readonly {x:number;z:number;out:Point;goods:readonly Goods[]}[]=[
  ...flowerStalls.map(([s,t,out])=>{
    const [x,z]=market(s,t),[u,v]=market(s,t+out)
    return {x,z,out:[u-x,v-z] as Point,goods:['flowers'] as const}
  }),
  ...fairStalls.map(({s,t,side})=>{
    const [x,z]=fair(s,t),[u,v]=fair(s,t-side)
    return {x,z,out:[u-x,v-z] as Point,goods:marketGoods}
  })]
function plannedTrade(w:World):CurbTrade{
  const out:CurbTrade={stalls:[],posts:[]}
  for(const [i,{x,z,out:[u,v],goods}] of planned.entries()){
    const edge=footPaths(w,[x,z],24)[0]
    if(!edge||w.wall(x,z,.7))continue
    const n=hash(x*7+z*13),seed=Math.floor(n*0x7fffffff),back=stallSize.depth/2+.42
    // The front of the table, local +v, looks at the buyers.
    const stall:CurbStall={x,z,angle:Math.atan2(-u,v),goods:goods[(i*5+Math.floor(n*3))%goods.length],seed}
    out.stalls.push(stall)
    out.posts.push({x:x-u*back,z:z-v*back,heading:Math.atan2(u,v),seed:seed^0x2f6b,edge,stall})
  }
  return out
}

// In a busy place about half the booths have somebody at the hatch, one in
// twelve in a quiet street.
function customer(w:World,r:MapDetail):Post|undefined{
  const h=kioskHash(r.id+'/customer')
  if(h>.08+.42*bustle(w,...r.p[0]))return
  const at=frame(r),v=kioskSize(r).depth/2+.86,[x,z]=at((h-.25)*.8,v),p=r.p[0]
  if(w.wall(x,z,.34)||w.wet(x,z))return
  const c=w.near(x,z)
  if(c.edges.some(e=>(isDrive(e.r)||isRail(e.r))&&!e.r.bridge&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+.7))return
  const paths=footPaths(w,[x,z],6)
  // A shopper in the middle of a narrow walk would hold everyone up.
  if(!paths.length||paths.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<1.05))return
  return {x,z,heading:Math.atan2(p[0]-x,p[1]-z),seed:Math.floor(h*0x7fffffff),edge:paths[0]}
}

function source(w:World,id:string,make:()=>CurbTrade){
  let known=plans.get(w)
  if(!known)plans.set(w,known=new Map())
  let plan=known.get(id)
  if(!plan)known.set(id,plan=make())
  return plan
}

// Stops where a player who knows the place says nobody traded. The rule only
// guesses, so their word wins: площа Поляка, issue #193.
const quiet=new Set(['stop/1738581416'])
const reach=46
export function curbTrade(w:World,c:Cell):CurbTrade{
  const steps=curbSteps(w,c)
  for(;;){const r=steps.next();if(r.done)return r.value}
}
// Yields after every source, so a streamed page spreads the path queries.
export function* curbSteps(w:World,c:Cell):Generator<void,CurbTrade>{
  const cached=byCell.get(c)
  if(cached)return cached
  const result:CurbTrade={stalls:[],posts:[]},x0=c.i*size,z0=c.j*size
  const mine=(x:number,z:number)=>x>=x0&&x<x0+size&&z>=z0&&z<z0+size
  const take=(plan:CurbTrade)=>{
    plan.stalls.forEach((s,i)=>{if(mine(s.x,s.z)){result.stalls.push(s);result.posts.push(plan.posts[i])}})
  }
  for(const b of bazaars){
    if(!b.gate)continue
    const [gx,gz]=b.gate.at
    if(gx<x0-reach||gx>x0+size+reach||gz<z0-reach||gz>z0+size+reach)continue
    take(source(w,b.id,()=>row(w,[gx,gz],reach,7,Math.round(gx*7+gz*13),marketGoods)))
    yield
  }
  for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++){
    for(const s of w.cells.get(key(i,j))?.details??[]){
      if(s.kind!=='bus_stop'||quiet.has(s.id))continue
      const h=kioskHash(s.id+'/trade'),[x,z]=s.p[0]
      // No trade at a stop in a quiet street.
      if(h>.4*bustle(w,x,z)||x<x0-20||x>x0+size+20||z<z0-20||z>z0+size+20)continue
      take(source(w,s.id,()=>row(w,s.p[0],19,1+Math.floor(h*8)%3,Math.floor(h*1e7),stopGoods)))
      yield
    }
  }
  if(planned.some(p=>mine(p.x,p.z))){
    take(source(w,'planned',()=>plannedTrade(w)))
    yield
  }
  for(const r of c.details)if(r.kind==='kiosk'){
    const post=customer(w,r)
    if(post)result.posts.push(post)
    yield
  }
  byCell.set(c,result)
  return result
}

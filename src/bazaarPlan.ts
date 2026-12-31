import {bazaars,within,type Bazaar,type Sign,type Style,type Trade} from './bazaarGrounds.ts'
import type {City,Point,Road} from './types.ts'

// Back-to-back rows with an aisle between each pair, broken by cross
// aisles. Spacing follows the 2014–2017 photographs of the city markets:
// stalls about 2.6 m wide, aisles 3–4 m. The positions are generated,
// not surveyed. The nearest stalls to the main entrance are kept.
export interface Stall {x:number;z:number;angle:number;width:number;depth:number;style:Style;trade:Trade;seed:number;sign?:Sign}
export interface Gate {x:number;z:number;angle:number;width:number;sign:Sign}
export interface BazaarPlan {bazaar:Bazaar;stalls:Stall[];gate?:Gate;aisles:Point[][]}
export type Blocked=(x:number,z:number,radius:number)=>boolean

const depth:Record<Style,number>={tent:2.2,lockup:2.6,rack:2,umbrella:2.2,shed:2.4}
const width:Record<Style,number>={tent:2.6,lockup:3,rack:2.8,umbrella:2.4,shed:2.6}
const aisle=3.4,crossAisle=4.2,run=7,inset=1.6
const signs:Partial<Record<Trade,Sign[]>>={produce:['ovochi','ovoshchi','produkty'],fruit:['ovoshchi','ovochi'],flowers:['kvity','tsvety'],
  meat:['miaso'],dairy:['moloko'],fish:['ryba'],clothes:['odezhda'],shoes:['vzuttia'],household:['khoz'],pets:['zoo'],secondhand:['secondhand'],parts:['zapchasti']}

export function hash(n:number){
  let k=Math.imul(n^n>>>16,0x7feb352d)
  k=Math.imul(k^k>>>15,0x846ca68b)
  return ((k^k>>>16)>>>0)/4294967296
}
function choose<V>(list:[V,number][],h:number){
  let t=h*list.reduce((s,[,w])=>s+w,0)
  for(const [v,w] of list)if((t-=w)<0)return v
  return list.at(-1)![0]
}
function edgeDistance(x:number,z:number,p:Point[]){
  let best=Infinity
  for(let i=0;i<p.length;i++){
    const [ax,az]=p[i],[bx,bz]=p[(i+1)%p.length],dx=bx-ax,dz=bz-az
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
    best=Math.min(best,Math.hypot(ax+dx*t-x,az+dz*t-z))
  }
  return best
}
function longestEdge(p:Point[]){
  let angle=0,longest=0
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[u,v]=p[(i+1)%p.length],l=Math.hypot(u-x,v-z)
    if(l>longest){longest=l;angle=Math.atan2(v-z,u-x)}
  }
  return angle
}

export function planBazaar(b:Bazaar,blocked:Blocked):BazaarPlan{
  const steps=planSteps(b,blocked)
  for(;;){const r=steps.next();if(r.done)return r.value}
}

// Yields after every pair of rows so streaming can spread the work.
export function* planSteps(b:Bazaar,blocked:Blocked,stem?:Blocked):Generator<void,BazaarPlan>{
  const a=b.axis??longestEdge(b.ground),c=Math.cos(a),s=Math.sin(a)
  const us=b.ground.map(([x,z])=>x*c+z*s),vs=b.ground.map(([x,z])=>z*c-x*s)
  const [u0,u1,v0,v1]=[Math.min(...us),Math.max(...us),Math.min(...vs),Math.max(...vs)]
  const seed=[...b.id].reduce((h,ch)=>Math.imul(h^ch.charCodeAt(0),16777619),2166136261)
  const at=(u:number,v:number):Point=>[u*c-v*s,u*s+v*c]
  const candidates:(Stall&{order:number,u:number,lane:number})[]=[]
  const pair=2*2.6+aisle
  let row=0
  for(let v=v0+inset+aisle;v<v1-inset;v+=pair,row++){
    for(const side of [-1,1]){
      let k=0
      for(let u=u0+inset;u<u1-inset;k++){
        const block=Math.floor(k/run),h=hash(seed+row*7919+block*104729+(side>0?31:0))
        const centre=v+side*(1.3),front=b.frontage
        const sample=at(u+1.3,centre)
        const style=b.perimeter&&edgeDistance(...sample,b.ground)<b.perimeter?'lockup':
          front&&edgeDistance(...sample,front.line)<front.reach?front.style:choose(b.styles,h)
        const w=width[style],d=depth[style]
        const x=u+w/2,[px,pz]=at(x,centre)
        // Fronts face the aisle on each side of the back-to-back pair.
        const angle=side>0?a:a+Math.PI
        const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([du,dv])=>at(x+du,centre+dv))
        const ok=corners.every(q=>within(q[0],q[1],b.ground))&&edgeDistance(px,pz,b.ground)>inset&&
          !blocked(px,pz,Math.hypot(w,d)/2+.5)&&!corners.some(q=>blocked(q[0],q[1],.4))
        if(ok){
          const trade=choose(b.trades,hash(h*1e9+block))
          const list=b.signed===false?undefined:signs[trade]
          const n=candidates.length+1
          candidates.push({x:px,z:pz,angle,width:w,depth:d,style,trade,seed:(seed^Math.imul(n,2654435761))>>>0,
            sign:list&&hash(n+seed)<.34?list[Math.floor(hash(n*3+seed)*list.length)]:undefined,order:0,u:x,lane:v+side*(2.6+aisle/2)})
        }
        u+=w+((k+1)%run===0?crossAisle:.15)
      }
    }
    yield
  }
  const gate=b.gate&&gateOn(b,blocked)
  const [gx,gz]=gate?[gate.x,gate.z]:b.gate?.at??[candidates[0]?.x??0,candidates[0]?.z??0]
  for(const q of candidates){
    // Keep the shop front all the way round before filling from the gate.
    const rim=b.perimeter&&edgeDistance(q.x,q.z,b.ground)<b.perimeter
    q.order=Math.hypot(q.x-gx,q.z-gz)
    for(const [x,z] of b.rowOrigins??[])q.order=Math.min(q.order,Math.hypot(q.x-x,q.z-z))
    if(rim)q.order-=Math.hypot(u1-u0,v1-v0)
  }
  const kept=candidates.filter(q=>!gate||Math.hypot(q.x-gate.x,q.z-gate.z)>gate.width/2+5)
    // Filter after assigning seeds so a tree never changes the stock or
    // shutters of the remaining stalls. Reserve the canopy, not just its legs.
    .filter(q=>!stem||!stem(q.x,q.z,Math.hypot(q.width/2+.15,q.depth/2+.25)+.2))
    .sort((p,q)=>p.order-q.order).slice(0,b.limit)
  // Shoppers walk the aisles in front of the kept stalls, in clear runs.
  const lanes=new Map<number,[number,number,number]>()
  for(const q of kept){
    const k=Math.round(q.lane*10),r=lanes.get(k)
    lanes.set(k,r?[Math.min(r[0],q.u-q.width/2),Math.max(r[1],q.u+q.width/2),q.lane]:[q.u-q.width/2,q.u+q.width/2,q.lane])
  }
  const aisles:Point[][]=[]
  for(const [start,end,v] of [...lanes.values()].sort((p,q)=>p[2]-q[2]||p[0]-q[0])){
    let run:Point[]=[]
    const close=()=>{
      const first=run[0],last=run.at(-1)
      run=[]
      if(!first||!last)return
      const length=Math.hypot(last[0]-first[0],last[1]-first[1])
      if(length<9)return
      if(!stem){aisles.push([first,last]);return}
      // The shopper follows a straight line. Check between the original
      // 1.5 m samples and prefer the centre before either parallel detour.
      const steps=Math.ceil(length/.25)
      for(const offset of [0,.45,-.45,.7,-.7]){
        const point=(i:number):Point=>[first[0]+c*length*i/steps-s*offset,first[1]+s*length*i/steps+c*offset]
        // Leave half a metre for turns where a shifted end crosses the boundary.
        const trim=offset?2:0
        if(length*(steps-2*trim)/steps<9)continue
        let clear=true
        for(let i=trim;i<=steps-trim;i++){
          const p=point(i)
          if(stem(...p,.58)||offset&&(!within(...p,b.ground)||blocked(...p,.36))){
            clear=false
            break
          }
        }
        if(clear){aisles.push([point(trim),point(steps-trim)]);return}
      }
    }
    for(let u=start;u<=end+.01;u+=1.5){
      const p=at(u,v)
      if(within(p[0],p[1],b.ground)&&!blocked(p[0],p[1],.5))run.push(p);else close()
    }
    close()
  }
  return {bazaar:b,stalls:kept.map(({order:_,u:__,lane:___,...rest})=>rest),gate,aisles}
}

// The arch spans the boundary at the point nearest the mapped entrance.
function gateOn(b:Bazaar,blocked:Blocked):Gate|undefined{
  const {at:[x,z],sign}=b.gate!
  let best:Gate|undefined,distance=Infinity
  for(let i=0;i<b.ground.length;i++){
    const [ax,az]=b.ground[i],[bx,bz]=b.ground[(i+1)%b.ground.length],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz)
    if(l<9)continue
    const t=Math.max(4.5/l,Math.min(1-4.5/l,((x-ax)*dx+(z-az)*dz)/(l*l)))
    const p:Point=[ax+dx*t,az+dz*t],d=Math.hypot(p[0]-x,p[1]-z)
    if(d<distance&&!blocked(p[0]-dx/l*3.3,p[1]-dz/l*3.3,.4)&&!blocked(p[0]+dx/l*3.3,p[1]+dz/l*3.3,.4)){
      distance=d;best={x:p[0],z:p[1],angle:Math.atan2(dz,dx),width:6.6,sign}
    }
  }
  return best
}

// Buildings, roads and parking from the map in 8 m buckets. The game
// adds its own wall test for streamed details.
type Segment=[Point,Point,number]
export function mapBlocker(city:Pick<City,'buildings'|'roads'|'areas'>,ground:Point[]):Blocked{
  const [l,t,r,d]=[Math.min(...ground.map(p=>p[0]))-20,Math.min(...ground.map(p=>p[1]))-20,Math.max(...ground.map(p=>p[0]))+20,Math.max(...ground.map(p=>p[1]))+20]
  const near=(p:Point[])=>p.some(([x,z])=>x>=l&&x<=r&&z>=t&&z<=d)
  const segments=new Map<number,Segment[]>(),shapes=new Map<number,Point[][]>()
  const key=(i:number,j:number)=>i*65536+j
  const add=<V>(map:Map<number,V[]>,x0:number,z0:number,x1:number,z1:number,v:V)=>{
    for(let i=Math.floor(x0/8);i<=Math.floor(x1/8);i++)for(let j=Math.floor(z0/8);j<=Math.floor(z1/8);j++){
      const list=map.get(key(i,j));if(list)list.push(v);else map.set(key(i,j),[v])
    }
  }
  const segment=(a:Point,b:Point,clear:number)=>add(segments,Math.min(a[0],b[0])-clear,Math.min(a[1],b[1])-clear,Math.max(a[0],b[0])+clear,Math.max(a[1],b[1])+clear,[a,b,clear] as Segment)
  const shape=(p:Point[])=>add(shapes,Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1])),p)
  for(const b of city.buildings)if(near(b.p)){
    shape(b.p)
    for(let k=0;k<b.p.length;k++)segment(b.p[k],b.p[(k+1)%b.p.length],.6)
  }
  for(const q of city.roads as Road[])if(near(q.p)){
    const clear=(q.w??3)/2+(q.type==='footway'||q.type==='path'||q.type==='steps'?.4:1.4)
    for(let k=1;k<q.p.length;k++)segment(q.p[k-1],q.p[k],clear)
  }
  for(const a of city.areas)if(['parking','water','pitch'].includes(a.type)&&near(a.p))shape(a.p)
  return (x,z,radius)=>{
    for(const p of shapes.get(key(Math.floor(x/8),Math.floor(z/8)))??[])if(within(x,z,p))return true
    const reach=Math.ceil(radius/8)
    for(let i=Math.floor(x/8)-reach;i<=Math.floor(x/8)+reach;i++)for(let j=Math.floor(z/8)-reach;j<=Math.floor(z/8)+reach;j++)
      for(const [a,b,clear] of segments.get(key(i,j))??[])if(edgeDistance(x,z,[a,b])<clear+radius)return true
    return false
  }
}

export function planAll(city:Pick<City,'buildings'|'roads'|'areas'>,extra?:Blocked){
  return bazaars.map(b=>{
    const map=mapBlocker(city,b.ground)
    return planBazaar(b,extra?(x,z,r)=>map(x,z,r)||extra(x,z,r):map)
  })
}

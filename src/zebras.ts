import {clearFootway,footPaths,sample,type FootEdge,type Step} from './footPaths.ts'
import {clamp,distance,isRail,key,nearest,size,type World} from './geography.ts'
import {phase,period,readyAt,type Approach,elapsedAt} from './signalPlan.ts'
import type {Crossing} from './crossings.ts'
import type {Motorist} from './traffic.ts'
import type {Point,Road} from './types.ts'

// Walking routes over the painted crossings. Each one leaves a pavement,
// stops at the kerb, crosses one or two carriageways and joins the pavement
// on the other side. The two directions keep right, 1.5 m apart.
export type Gate={crossing:Crossing;lights:Approach[];seconds:number}
// Where a walker may leave this pavement for a crossing.
type Exit={at:number;first:Step;id:number;seen?:boolean}
// Somebody on a crossing, or about to step onto it. (u,v) is the way they
// walk, `left` the distance to the far kerb.
export type Crosser={x:number;z:number;u:number;v:number;left:number;waiting:boolean}

const setback=.78
// How far from the kerb the pavement may run.
const reach=14
// Metres right of the middle. The others are for a post at the kerb.
const lanes=[.75,1.1,.4]
type Blocked=(x:number,z:number,r:number)=>boolean
const steady=1.2

function smooth(world:World,a:Point,b:Point,pavement:boolean){
  const n=Math.max(1,Math.ceil(distance(a,b)/.25))
  let last=world.ground(...a)
  for(let i=0;i<=n;i++){
    const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n,y=world.ground(x,z)
    if(Math.abs(y-last)>.17)return false
    last=y
    if(pavement?!clearFootway(world,x,z):world.wall(x,z,.35)||world.wet(x,z))return false
  }
  return true
}
// Lamp posts, signals and signs come with the loaded street, so the map alone
// does not know them. Cars on the carriageway do not count.
function posts(blocked:Blocked,a:Point,b:Point,road:boolean){
  const len=distance(a,b),n=Math.max(1,Math.ceil(len/.25))
  for(let i=0;i<=n;i++){
    const d=len*i/n
    if(road&&d>1&&len-d>1)continue
    if(blocked(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,.35))return true
  }
  return false
}
function overRails(world:World,a:Point,b:Point){
  for(let i=0;i<=4;i++){
    const p:Point=[a[0]+(b[0]-a[0])*i/4,a[1]+(b[1]-a[1])*i/4]
    if(world.near(...p).edges.some(e=>isRail(e.r)&&distance(p,nearest(...p,e.a,e.b))<3.2))return true
  }
  return false
}

// A kerb point `side` metres from the road axis, for walkers heading `way`.
function point(c:Crossing,side:number,way:number,lane:number):Point{
  const along=side*c.skew+lane*way
  return [c.center[0]-c.dz*side+c.dx*along,c.center[1]+c.dx*side+c.dz*along]
}
// The nearest pavement with a clear straight line to the kerb.
function landing(world:World,p:Point,blocked:Blocked){
  const found:{edge:FootEdge;at:number;d:number;q:Point}[]=[]
  for(const edge of footPaths(world,p,reach)){
    if(edge.len<3||edge.access||edge.crossing||edge.r.footway==='crossing')continue
    const u=(edge.b[0]-edge.a[0])/edge.len,v=(edge.b[1]-edge.a[1])/edge.len
    const at=clamp((p[0]-edge.a[0])*u+(p[1]-edge.a[1])*v,.4,edge.len-.4)
    const q:Point=[edge.a[0]+u*at,edge.a[1]+v*at],d=distance(p,q)
    if(d>.05&&d<reach)found.push({edge,at,d,q})
  }
  found.sort((a,b)=>a.d-b.d)
  return found.slice(0,8).find(f=>smooth(world,p,f.q,true)&&!posts(blocked,p,f.q,false))
}
type Onward={edge:FootEdge;at:number;sign:number}|null
const onward=new WeakMap<World,WeakMap<FootEdge,[Onward|undefined,Onward|undefined]>>()
// Pavements often stop at a corner or a driveway a few metres short of the
// next one. Find where somebody who has run out of path can carry on, never
// back the way they came.
export function carryOn(world:World,w:Step&{x:number;z:number;heading:number}):Step|undefined{
  let known=onward.get(world)
  if(!known)onward.set(world,known=new WeakMap())
  let ends=known.get(w.edge)
  if(!ends)known.set(w.edge,ends=[undefined,undefined])
  const side=w.sign===1?1:0,p:Point=[w.x,w.z]
  let to=ends[side]
  if(to===undefined){
    const s=Math.sin(w.heading),c=Math.cos(w.heading)
    let best=9
    to=null
    for(const edge of footPaths(world,p,8)){
      if(edge.r===w.edge.r||edge.len<4||edge.total<9||edge.access||edge.crossing||edge.r.footway==='crossing')continue
      const u=(edge.b[0]-edge.a[0])/edge.len,v=(edge.b[1]-edge.a[1])/edge.len
      const at=clamp((p[0]-edge.a[0])*u+(p[1]-edge.a[1])*v,.4,edge.len-.4)
      const q:Point=[edge.a[0]+u*at,edge.a[1]+v*at],d=distance(p,q)
      if(d<.3||(q[0]-p[0])*s+(q[1]-p[1])*c<-.3*d)continue
      const ahead=u*s+v*c,far=at>edge.len/2
      const sign=(ahead>0?edge.len-at:at)>4?ahead>0?1:-1:far?-1:1
      const cost=d+(1-ahead*sign)*1.5
      if(cost<best&&smooth(world,p,q,true)){best=cost;to={edge,at,sign}}
    }
    ends[side]=to
  }
  if(!to)return
  const q=sample(to)
  if(distance(p,q)<.05||!smooth(world,p,q,true))return
  const len=distance(p,q)
  return {edge:{a:p,b:q,len,start:0,total:len,r:to.edge.r,access:{...to},back:{edge:w.edge,at:w.at,sign:-w.sign}},at:0,sign:1}
}
function lights(world:World,c:Crossing){
  return (world.signals?.entries??[]).filter(({lane:l,center})=>{
    if(Math.abs(l.u*c.dx+l.v*c.dz)<.85)return false
    const dx=c.center[0]-center[0],dz=c.center[1]-center[1],along=dx*l.u+dz*l.v
    return along>0&&along<34&&Math.abs(dx*l.v-dz*l.u)<c.half+1
  })
}

function route(world:World,start:Crossing,around:Crossing[],way:number,lane:number,blocked:Blocked){
  const from=landing(world,point(start,-way*(start.half+setback),way,lane),blocked)
  if(!from)return
  const legs:{a:Point;b:Point;c?:Crossing}[]=[]
  let c=start,s=way
  legs.push({a:from.q,b:point(c,-s*(c.half+setback),s,lane)})
  for(let n=0;;n++){
    const a=legs.at(-1)!.b,b=point(c,s*(c.half+setback),s,lane)
    if(!smooth(world,a,b,false)||overRails(world,a,b)||posts(blocked,a,b,true))return
    legs.push({a,b,c})
    // On a divided street carry on over the other carriageway.
    const hx=-c.dz*s,hz=c.dx*s
    let next:{c:Crossing;s:number;p:Point;d:number}|undefined
    if(n<2)for(const o of around){
      const cosine=-o.dz*hx+o.dx*hz
      if(o===c||Math.abs(cosine)<.85||legs.some(l=>l.c===o))continue
      const turn=Math.sign(cosine),p=point(o,-turn*(o.half+setback),turn,lane)
      const d=(p[0]-b[0])*hx+(p[1]-b[1])*hz
      if(d>-.3&&d<18&&Math.abs((p[0]-b[0])*hz-(p[1]-b[1])*hx)<4&&(!next||d<next.d)&&smooth(world,b,p,true)&&!posts(blocked,b,p,false))next={c:o,s:turn,p,d}
    }
    const to=landing(world,b,blocked)
    // A walk along the median must not end the trip in the middle.
    if(!next||to&&next.d>9){
      // One mapped footway may run straight over the road, on to both pavements.
      if(!to||to.edge===from.edge&&Math.abs(to.at-from.at)<start.half*2)return
      legs.push({a:b,b:to.q})
      return {from,to,legs}
    }
    if(distance(b,next.p)>.05)legs.push({a:b,b:next.p})
    c=next.c;s=next.s
  }
}

export class Zebras{
  private world:World
  private blocked:Blocked
  private known=new Set<Crossing>()
  private waiting:Crossing[]=[]
  private exits=new WeakMap<FootEdge,Exit[]>()
  // Two halves of a divided street find the same trip from the far side.
  private taken=new Set<string>()
  routes:{first:Step;id:number;metres:number;from:FootEdge;crossing:Crossing;way:number;name:string}[]=[]
  constructor(world:World,blocked:Blocked=()=>false){this.world=world;this.blocked=blocked}
  // Note the crossings around a point. They are planned one by one, because
  // looking for the pavement beside each takes a fraction of a millisecond.
  around(x:number,z:number,radius:number){
    for(let i=Math.floor((x-radius)/size);i<=Math.floor((x+radius)/size);i++)
      for(let j=Math.floor((z-radius)/size);j<=Math.floor((z+radius)/size);j++)
        for(const c of this.world.cells.get(key(i,j))?.crossings??[]){
          if(c.paint==='none'||this.known.has(c))continue
          this.known.add(c)
          this.waiting.push(c)
        }
  }
  plan(all=false){
    do{
      const c=this.waiting.pop()
      if(!c)return
      this.add(c,1);this.add(c,-1)
    }while(all)
  }
  // Nobody has set out here since the street was loaded: look for new posts.
  open(exit:Exit){
    if(exit.seen)return true
    exit.seen=true
    for(let e=exit.first.edge;;){
      if(posts(this.blocked,e.a,e.b,!!e.gate)){this.again(exit.first.edge);return false}
      const next=e.access!.edge
      if(!next.zebra)return true
      e=next
    }
  }
  // Somebody has stood in front of something on this route for a while. Look
  // again now that the street around it is loaded.
  again(edge:FootEdge){
    const old=this.routes.find(r=>r.first.edge.r===edge.r)
    if(!old)return
    this.routes=this.routes.filter(r=>r!==old)
    this.taken.delete(old.name)
    this.exits.set(old.from,this.exits.get(old.from)!.filter(e=>e.first!==old.first))
    this.add(old.crossing,old.way)
  }
  at(edge:FootEdge){return this.exits.get(edge)}
  private add(c:Crossing,way:number){
    let plan:ReturnType<typeof route>
    for(const lane of lanes)if(plan=route(this.world,c,this.world.near(...c.center).crossings,way,lane,this.blocked))break
    if(!plan)return
    const {from,to,legs}=plan,name=[from.q,to.q].flat().map(v=>v.toFixed(1)).join()
    if(this.taken.has(name))return
    this.taken.add(name)
    const id=Math.imul((c.id??0)^Math.round(c.center[0]*10),0x9e3779b9)>>>0
    const r:Road={id,type:'footway',footway:'crossing',w:1.4,p:legs.map(l=>l.a)}
    const edges=legs.map(({a,b,c}):FootEdge=>{
      const len=distance(a,b)
      return {a,b,len,start:0,total:len,r,zebra:true,
        gate:c&&{crossing:c,lights:lights(this.world,c),seconds:len/steady}}
    })
    // Turn towards the longer end of the pavement.
    const step=(l:typeof to,other:typeof to):Step=>({edge:l.edge,at:l.at,
      sign:l.edge===other.edge?l.at>other.at?1:-1:l.at<l.edge.len/2?1:-1})
    edges.forEach((e,i)=>{
      e.access=edges[i+1]?{edge:edges[i+1],at:0,sign:1}:step(to,from)
      e.back=i?{edge:edges[i-1],at:edges[i-1].len,sign:-1}:step(from,to)
    })
    const first:Step={edge:edges[0],at:0,sign:1}
    this.routes.push({first,id:Math.imul(id^way,0x5bd1e995)>>>0,metres:edges.reduce((s,e)=>s+e.len,0),from:from.edge,crossing:c,way,name})
    const list=this.exits.get(from.edge)??[]
    list.push({at:from.at,first,id})
    this.exits.set(from.edge,list)
  }
}

type Mover={x:number;z:number;u:number;v:number;speed:number;reach:number}
// Whether every driver near the crossing has passed, has stopped or can still
// stop with an easy foot on the brake.
function stoppable(c:Crossing,m:Mover){
  const dx=m.x-c.center[0],dz=m.z-c.center[1]
  const side=dz*c.dx-dx*c.dz,along=dx*c.dx+dz*c.dz-side*c.skew
  if(Math.abs(along)>60||Math.abs(side)>c.half+9)return true
  const turn=m.u*c.dx+m.v*c.dz,on=Math.abs(side)<c.half+1.6
  const gap=Math.abs(along)-1.9-m.reach
  if(on&&gap<=0)return false
  if(m.speed<.4)return true
  if(!on||Math.abs(turn)<.6){
    // Turning in from a side street.
    const closing=-(dx*m.u+dz*m.v)
    return closing<=0||Math.hypot(dx,dz)>Math.min(c.half+4,9)+m.speed*1.3
  }
  if(along*turn>0)return true
  return gap>m.speed**2/6.4+m.speed*.35+1
}
export function mayCross(world:World,gate:Gate,cars:readonly Motorist[],others:readonly Mover[]){
  const time=world.signals?.time??0
  for(const {offset} of gate.lights){
    if(phase(time,offset)!=='red'||readyAt-elapsedAt(time,offset)<gate.seconds)return false
  }
  for(const c of cars)if(!c.lane.road.bridge&&!stoppable(gate.crossing,{x:c.x,z:c.z,u:c.u,v:c.v,speed:c.speed,reach:c.service?.coach||c.service?.trolleybus?5.6:c.service?3:2.3}))return false
  for(const m of others)if(!stoppable(gate.crossing,m))return false
  return true
}

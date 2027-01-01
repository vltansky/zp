import {distance,inArea,isDrive,isRail,kerbless,nearest,random,size,type Cell,type Edge,type World} from './geography.ts'
import {typed} from './doorPlan.ts'
import {nearStem} from './stemClearance.ts'
import type {Building,Point} from './types.ts'

// A resident leaving a stair door cuts across the lawn when the mapped
// route to the pavement is much longer than the straight line (photo y2,
// docs/places/desire-paths.md).
type Desire={building:number,door:number,from:Point,to:Point,ratio:number,trail:Point[],width:number,seed:number}
type Candidate={building:number,door:number,ratio:number,reason:'trodden'|'short'|'far'|'blocked'|'open'|'measured'|'skipped'}
const detour=1.4
// Two in three qualifying doors show a trail. The rest stand for lawns
// that are fenced, mown or watched by a caretaker (docs/places/desire-paths.md).
const share=3
const measured=[114432041,52500958]
const measuredReach=35
const reserved=new Set(['parking','pitch','playground','water','flowerbed','sand','construction','garages'])
const plans=new WeakMap<World,{paths:Desire[],candidates:Candidate[]}>()

const pavement=(e:Edge)=>!isRail(e.r)&&!e.r.bridge&&e.r.type!=='steps'&&!kerbless(e.r)&&e.r.type!=='track'
const node=([x,z]:Point)=>`${x.toFixed(1)},${z.toFixed(1)}`
function around(w:World,[x,z]:Point,r=1){
  const out:Cell[]=[]
  const i=Math.floor(x/size),j=Math.floor(z/size)
  for(let a=i-r;a<=i+r;a++)for(let b=j-r;b<=j+r;b++)out.push(w.at(a,b))
  return out
}

type Graph={stops:Map<Edge,[number,Point][]>,links:Map<string,[string,number][]>}
const along=(e:Edge,p:Point)=>{
  const l=distance(e.a,e.b)||1
  return ((p[0]-e.a[0])*(e.b[0]-e.a[0])+(p[1]-e.a[1])*(e.b[1]-e.a[1]))/l/l
}
// Mapped lanes, paths and pavements around the typed homes. Ways meet
// mid-segment (a T-junction lies on the other way's straight run), so an
// end that touches another edge splits it there.
function graph(w:World,cells:Set<Cell>):Graph{
  const stops=new Map<Edge,[number,Point][]>()
  const put=(e:Edge,p:Point)=>{
    if(!stops.has(e))stops.set(e,[[0,e.a],[1,e.b]])
    const list=stops.get(e)!
    if(!list.some(([,q])=>q===p))list.push([along(e,p),p])
  }
  const margin=.3,margin2=margin*margin
  type Seg={e:Edge;ax:number;az:number;dx:number;dz:number;invLenSq:number;minX:number;maxX:number;minZ:number;maxZ:number}
  const segCache=new Map<Edge,Seg>()
  const segOf=(e:Edge):Seg=>{
    let s=segCache.get(e)
    if(!s){
      const ax=e.a[0],az=e.a[1],bx=e.b[0],bz=e.b[1],dx=bx-ax,dz=bz-az
      s={e,ax,az,dx,dz,invLenSq:1/(dx*dx+dz*dz||1),
        minX:Math.min(ax,bx)-margin,maxX:Math.max(ax,bx)+margin,
        minZ:Math.min(az,bz)-margin,maxZ:Math.max(az,bz)+margin}
      segCache.set(e,s)
    }
    return s
  }
  const hits=(s:Seg,p:Point)=>{
    const px=p[0],pz=p[1]
    if(px<s.minX||px>s.maxX||pz<s.minZ||pz>s.maxZ)return false
    let u=((px-s.ax)*s.dx+(pz-s.az)*s.dz)*s.invLenSq
    if(u<0)u=0;else if(u>1)u=1
    const ox=px-s.ax-s.dx*u,oz=pz-s.az-s.dz*u
    return ox*ox+oz*oz<margin2
  }
  for(const c of cells){
    const segs:Seg[]=[]
    for(const e of c.edges)if(!isRail(e.r))segs.push(segOf(e))
    for(let i=0;i<segs.length;i++){
      const s=segs[i],e=s.e
      put(e,e.a)
      for(let j=0;j<segs.length;j++){
        if(i===j)continue
        const f=segs[j].e
        if(hits(s,f.a))put(e,f.a)
        if(hits(s,f.b))put(e,f.b)
      }
    }
  }
  const links=new Map<string,[string,number][]>()
  const link=(a:string,b:string,d:number)=>{
    if(!links.has(a))links.set(a,[])
    links.get(a)!.push([b,d])
  }
  for(const list of stops.values()){
    list.sort((a,b)=>a[0]-b[0])
    for(let i=1;i<list.length;i++){
      const a=node(list[i-1][1]),b=node(list[i][1]),d=distance(list[i-1][1],list[i][1])
      link(a,b,d);link(b,a,d)
    }
  }
  return {stops,links}
}
// The two stops either side of p on e, with the walk from p to each.
function bracket({stops}:Graph,e:Edge,p:Point):[string,number][]{
  const list=stops.get(e)
  if(!list)return []
  const t=along(e,p)
  let i=list.findIndex(([u])=>u>=t)
  if(i<0)i=list.length-1
  return [list[Math.max(i-1,0)],list[i]].map(([,q])=>[node(q),distance(p,q)])
}
const horizon=400
// Shortest mapped walk between two points on edges, up to the horizon.
function walk(net:Graph,start:Point,on:Edge,goal:Point,end:Edge){
  let done=on===end?distance(start,goal):Infinity
  const ends=new Map(bracket(net,end,goal))
  const best=new Map(bracket(net,on,start))
  const open=[...best.keys()],seen=new Set<string>()
  // A few hundred stops within the horizon: a linear scan is enough.
  while(open.length){
    let k=0
    for(let i=1;i<open.length;i++)if(best.get(open[i])!<best.get(open[k])!)k=i
    const at=open.splice(k,1)[0],d=best.get(at)!
    if(d>=Math.min(done,horizon))break
    seen.add(at)
    const tail=ends.get(at)
    if(tail!==undefined)done=Math.min(done,d+tail)
    for(const [n,l] of net.links.get(at)??[]){
      if(seen.has(n)||d+l>=(best.get(n)??Infinity))continue
      if(!best.has(n))open.push(n)
      best.set(n,d+l)
    }
  }
  return done
}

function plan(w:World){
  const paths:Desire[]=[],candidates:Candidate[]=[]
  const yards=w.city.buildings.filter(b=>measured.includes(b.id))
  const nearMeasured=(q:Point)=>yards.some(b=>b.p.some((a,i)=>distance(q,nearest(...q,a,b.p[(i+1)%b.p.length]))<measuredReach))
  // Is the lawn at q free to walk? Hard surfaces count separately as paved.
  const block=(q:Point)=>{
    const [x,z]=q,c=w.near(x,z)
    return w.wall(x,z,.6)||w.wet(x,z)||nearStem(w,x,z,.45)||nearMeasured(q)||
      c.areas.some(a=>reserved.has(a.type)&&inArea(x,z,a))||
      c.parked.some(o=>Math.hypot(o.x-x,o.z-z)<2.7)||
      c.items.some(o=>distance(o.p,q)<.9)||
      c.solids.some(s=>s.p.length>=2&&s.p.some((a,i)=>i>0&&distance(q,nearest(x,z,s.p[i-1],a))<(s.id?.startsWith('return/')?1.2:.7)))||
      c.edges.some(e=>isDrive(e.r)&&e.r.type!=='service'&&distance(q,nearest(x,z,e.a,e.b))<e.r.w/2+.3)
  }
  const typedDoors:[Building,typeof w.walkPlans extends Map<Building,infer D>?D:never][]=[]
  for(const entry of w.walkPlans)if(typed(w,entry[0]))typedDoors.push(entry)
  let built:Graph|undefined
  const net=()=>{
    if(built)return built
    const cells=new Set<Cell>()
    for(const [,doors] of typedDoors)for(const d of doors)for(const c of around(w,d.p,2))cells.add(c)
    return built=graph(w,cells)
  }
  const paved=(q:Point)=>w.near(...q).edges.some(e=>distance(q,nearest(...q,e.a,e.b))<e.r.w/2+.2)
  for(const [b,doors] of typedDoors){
    for(const [i,d] of doors.entries()){
      const note=(reason:Candidate['reason'],ratio=0)=>candidates.push({building:b.id,door:i,ratio,reason})
      if(!d.to){note('open');continue}
      if(nearMeasured(d.p)){note('measured');continue}
      const len=distance(d.p,d.to),u=(d.to[0]-d.p[0])/len,v=(d.to[1]-d.p[1])/len
      // Leave the approach past the stoop, where the trodden line begins.
      const off=Math.min(2.6,len*.45),from:Point=[d.p[0]+u*off,d.p[1]+v*off]
      const {edge:on}=w.street(...d.to)
      if(!on){note('open');continue}
      const goal=target(w,b,from,on)
      if(!goal){note('far');continue}
      const {q,edge}=goal
      const mapped=walk(net(),d.to,on,goal.foot,edge)
      // No mapped link within the surrounding pages: the walk is longer
      // than any lawn crossing, so the shortcut qualifies.
      const straight=distance(from,q),ratio=Math.min(99,(len-off+mapped)/straight)
      if(straight<5||ratio<=detour){note('short',ratio);continue}
      const seed=Math.abs(Math.round(from[0]*313+from[1]*197))
      const nx=-(q[1]-from[1])/straight,nz=(q[0]-from[0])/straight
      const bow=(seed%2?1:-1)*Math.min(1.4,straight*.06)
      const trail:Point[]=[]
      const steps=Math.ceil(straight/.5)
      let grass=0,ok=true
      for(let k=0;k<=steps;k++){
        const t=k/steps,s=Math.sin(t*Math.PI)*bow
        const p:Point=[from[0]+(q[0]-from[0])*t+nx*s,from[1]+(q[1]-from[1])*t+nz*s]
        if(paved(p)){trail.push(p);continue}
        if(block(p)){ok=false;break}
        grass++
        trail.push(p)
      }
      if(!ok||grass<steps*.6){note('blocked',ratio);continue}
      if((b.id*5+i*11)%share===0){note('skipped',ratio);continue}
      note('trodden',ratio)
      paths.push({building:b.id,door:i,from,to:q,ratio,trail,width:.4+seed%7*.05,seed})
    }
  }
  return {paths,candidates}
}

// Nearest pavement the door can see: a footway or path, or the kerb of a
// street that carries its own pavement. Service lanes are yard drives.
function target(w:World,b:Building,from:Point,on:Edge){
  let best:{q:Point,foot:Point,edge:Edge}|undefined,d=45
  for(const c of around(w,from))for(const e of c.edges){
    if(!pavement(e)||e===on)continue
    const foot=nearest(...from,e.a,e.b),r=distance(from,foot)
    if(r<1)continue
    // Stop at the kerb of a street, at the edge of a footway.
    const stop=isDrive(e.r)?e.r.w/2+.8:e.r.w/2
    const q:Point=[foot[0]+(from[0]-foot[0])*stop/r,foot[1]+(from[1]-foot[1])*stop/r]
    const gap=distance(from,q)
    if(gap>=d||b.p.some((a,i)=>crosses(from,q,a,b.p[(i+1)%b.p.length])))continue
    d=gap
    best={q,foot,edge:e}
  }
  return best
}
function crosses([ax,az]:Point,[bx,bz]:Point,[cx,cz]:Point,[dx,dz]:Point){
  const s=(px:number,pz:number,qx:number,qz:number,rx:number,rz:number)=>(qx-px)*(rz-pz)-(qz-pz)*(rx-px)
  return s(ax,az,bx,bz,cx,cz)*s(ax,az,bx,bz,dx,dz)<0&&s(cx,cz,dx,dz,ax,az)*s(cx,cz,dx,dz,bx,bz)<0
}

export function desirePlan(w:World){
  let p=plans.get(w)
  if(!p){p=plan(w);plans.set(w,p)}
  return p
}

// Bare earth in the ground mask, painted with the grove wear before paths
// and paving so a lane or footway the trail crosses keeps its surface. The
// plan is city-wide, so both sides of a page gutter stamp the same trail.
export function paintDesirePaths(g:CanvasRenderingContext2D,w:World,c:Cell){
  const x0=c.i*size-2,z0=c.j*size-2,x1=x0+size+4,z1=z0+size+4
  g.save()
  g.lineCap=g.lineJoin='round'
  for(const {trail,width,seed} of desirePlan(w).paths){
    if(!trail.some(([x,z])=>x>x0&&x<x1&&z>z0&&z<z1))continue
    const rnd=random(seed)
    // Wobble along the line: feet drift a hand's width either side.
    const line=trail.map(([x,z],k)=>{
      const n=trail[Math.min(k+1,trail.length-1)],m=trail[Math.max(k-1,0)]
      const l=Math.hypot(n[0]-m[0],n[1]-m[1])||1,s=Math.sin(k*.7+seed)*.12
      return [x-(n[1]-m[1])/l*s,z+(n[0]-m[0])/l*s] as Point
    })
    g.beginPath()
    for(const q of line)g.lineTo(...q)
    for(const [scale,alpha] of [[2.4,.2],[1.6,.45],[1,.92]]){
      g.lineWidth=width*scale
      g.strokeStyle='rgba(24,0,0,'+alpha+')'
      g.stroke()
    }
    // Grass tufts that survive in the middle of the trail.
    for(let k=2;k<line.length-2;k+=2){
      if(rnd()<.6)continue
      const [x,z]=line[k]
      g.beginPath()
      g.ellipse(x+(rnd()-.5)*width*.4,z+(rnd()-.5)*width*.4,.06+rnd()*.1,.04+rnd()*.06,rnd()*3,0,Math.PI*2)
      g.fillStyle='#a8000052'
      g.fill()
    }
  }
  g.restore()
}

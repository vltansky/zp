import {forebayWay,spillwayWay} from './dniproHesPlan.ts'
import type {Walkway} from './underpass.ts'
import type {Gate} from './zebras.ts'
import {distance,inArea,isDrive,isRail,nearest,size,type World,type Edge} from './geography.ts'
import {sidewalkBands,displacedWalks,type Band} from './pavement.ts'
import {blockSidewalk,courtPaths,gateWalk,insideWalk,unlined} from './paths.ts'
import {neighbourWalks} from './nearby.ts'
import {bazaarAisles} from './bazaars.ts'
import type {Point,Road} from './types.ts'

export type Step={edge:FootEdge;sign:number;at:number}
export type FootEdge=Edge & {fromDoor?:boolean;access?:Step;source?:'courtyard'|'verge'|'block'|'subway'|'promenade'|'market';crossing?:Walkway;chain?:FootEdge[];
  // Part of a route over a painted crossing, see zebras.ts. `gate` marks the
  // carriageway and `back` leads to where the walker came from.
  zebra?:boolean;gate?:Gate;back?:Step
  // A short way to a bench, a kiosk or a sight, see errands.ts: the free room
  // a walker needs there.
  errand?:number}
export function publicPath(r:Road){
  return !r.bridge&&r.footway!=='crossing'&&
    (r.type==='footway'||r.type==='pedestrian'||r.type==='path')
}
function strip(p:Point[],w:number,source:FootEdge['source']){
  const total=p.slice(1).reduce((s,b,i)=>s+distance(p[i],b),0)
  if(total<9)return []
  // Keep generated keys local. Neither the OSM graph nor rendered paths
  // should acquire new IDs when a pedestrian changes direction.
  const id=p.flat().reduce((seed,v)=>Math.imul(seed^Math.round(v*100),16777619),-2128831035)
  const r:Road={id,w,p,type:'footway'}
  const chain:FootEdge[]=[]
  let start=0
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],len=distance(a,b)
    if(len<.01)continue
    chain.push({a,b,len,r,start,total,source,chain})
    start+=len
  }
  return chain
}
const promenade=new WeakMap<Edge,FootEdge[]>()
function broadWalk(world:World,e:Edge){
  if(e.r.type!=='pedestrian'||e.len<32)return []
  const known=promenade.get(e)
  if(known)return known
  const result:FootEdge[]=[]
  const mid:Point=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2]
  const area=world.near(...mid).areas.find(a=>a.use==='footway'&&inArea(...mid,a))
  if(area){
    const ux=(e.b[0]-e.a[0])/e.len,uz=(e.b[1]-e.a[1])/e.len
    // Keep the centreline for through travel. Additional pedestrian
    // routes end within the paved area, clear of the planted edges.
    for(const side of [-1,1]){
      const points:Point[]=[]
      const n=Math.ceil((e.len-17)/1.5)
      for(let i=0;i<=n;i++){
        const t=7+(e.len-17)*i/n
        const d=side*(2.74+.38*Math.sin(t*.091+side))
        const p:Point=[e.a[0]+t*ux-d*uz,e.a[1]+t*uz+d*ux]
        if(!inArea(...p,area)||world.wall(...p,.42)||world.wet(...p))break
        if(i%7===0||i===n)points.push(p)
      }
      result.push(...strip(points,1.55,'promenade'))
    }
  }
  promenade.set(e,result)
  return result
}

const yards=new WeakMap<World,FootEdge[]>()
const blocks=new WeakMap<Road,FootEdge[]>()
const kerbs=new WeakMap<Edge,FootEdge[]>()
// Offset sidewalk strips on adjoining bends can overlap without sharing
// a vertex. Join only consecutive short strips on the same side of the same
// way, where the painted round caps meet and the centre stays off traffic.
const fragments=new WeakMap<Band,FootEdge[]>()
function aroundBend(world:World,e:Edge,b:Band){
  const known=fragments.get(b)
  if(known)return known
  const side=(r:Edge,p:Point)=>Math.sign((r.b[0]-r.a[0])*(p[1]-r.a[1])-(r.b[1]-r.a[1])*(p[0]-r.a[0]))
  const bank=side(e,b.a)
  const run=[b],points:Point[]=[b.a,b.b]
  for(const forward of [false,true]){
    let prev=e
    while(true){
      const joint=forward?prev.b:prev.a
      const next=world.near(...joint).edges.find(o=>o.r===e.r&&o!==prev&&
        (forward?o.a===joint&&o.start>prev.start:o.b===joint&&o.start<prev.start))
      if(!next)break
      const end=forward?points.at(-1)!:points[0]
      const other=sidewalkBands(world,next).find(band=>side(next,band.a)===bank&&
        distance(band.a,band.b)<9&&distance(end,forward?band.a:band.b)<band.width)
      if(!other)break
      const p=forward?other.a:other.b
      const mid:Point=[(p[0]+end[0])*.5,(p[1]+end[1])*.5]
      if(world.wall(...mid,.35)||world.wet(...mid)||world.near(...mid).edges.some(o=>
        !o.r.bridge&&(isDrive(o.r)||isRail(o.r))&&distance(mid,nearest(...mid,o.a,o.b))<o.r.w/2+.58))break
      if(forward){
        points[points.length-1]=mid
        points.push(other.b);run.push(other)
      }else{
        points[0]=mid
        points.unshift(other.a);run.unshift(other)
      }
      prev=next
    }
  }
  // Road axes extend through junctions. Stop at the last walkable
  // sample rather than joining the pavement to an intersecting lane.
  const free=(p:Point)=>!world.near(...p).edges.some(o=>!o.r.bridge&&
    (isDrive(o.r)||isRail(o.r))&&distance(p,nearest(...p,o.a,o.b))<o.r.w/2+.58)
  for(const i of [0,points.length-1]){
    const p=points[i],q=points[i===0?1:i-1]
    const count=Math.ceil(distance(p,q)/.2)
    for(let k=1;k<=count&&!free(points[i]);k++){
      points[i]=[p[0]+(q[0]-p[0])*k/count,p[1]+(q[1]-p[1])*k/count]
    }
  }
  const chain=strip(points,b.width,'verge')
  // A wholly clipped end can collapse to a duplicate point. Do not
  // shift the remaining segments onto the wrong source bands.
  let segment=0
  run.forEach((band,i)=>{
    const part=distance(points[i],points[i+1])<.01?undefined:chain[segment++]
    fragments.set(band,part?[part]:[])
  })
  return fragments.get(b)!
}
// Keep the original strips and their population seeds. Only a walker
// reaching a bend needs the connection to the neighbouring strip.
type Verge={world:World;road:Edge;before?:FootEdge|null;after?:FootEdge|null}
const verges=new WeakMap<FootEdge,Verge>()
const bends=new WeakMap<FootEdge,{from:FootEdge;to:FootEdge}>()
function sides(world:World,e:Edge){
  let list=kerbs.get(e)
  if(!list){
    list=sidewalkBands(world,e).flatMap(b=>{
      if(distance(b.a,b.b)<9)return aroundBend(world,e,b)
      const [edge]=strip([b.a,b.b],b.width,'verge')
      verges.set(edge,{world,road:e})
      return edge
    })
    kerbs.set(e,list)
  }
  return list
}
const damPavements=new WeakMap<World,FootEdge[]>()
function damFootPaths(world:World){
  const known=damPavements.get(world)
  if(known)return known
  const result:FootEdge[]=[]
  const runs=world.damCrossings
  const points=(run:NonNullable<ReturnType<typeof runs.get>>,side:number)=>[0,...run.segments.map(e=>e.end)].map(s=>{
    const [x,,z]=run.walk(s,side)
    return [x,z] as Point
  })
  for(const side of [-1,1]){
    const crest=runs.get(spillwayWay),forebay=runs.get(forebayWay)
    // The crest and forebay share a physical corner. Keep its short
    // connector in the same walking chain so the crowd crosses the joint.
    if(crest&&forebay)result.push(...strip([...points(crest,side),...points(forebay,side)],1.65,'verge'))
    for(const run of runs.values()){
      if(crest&&forebay&&(run===crest||run===forebay))continue
      result.push(...strip(points(run,side),1.65,'verge'))
    }
  }
  damPavements.set(world,result)
  return result
}

const aisles=new WeakMap<Point[],FootEdge[]>()
export function footPaths(world:World,p:Point,radius:number){
  const result:FootEdge[]=[],seen=new Set<Edge>(),local=new Set<Road>()
  for(let i=Math.floor((p[0]-radius)/size);i<=Math.floor((p[0]+radius)/size);i++){
    for(let j=Math.floor((p[1]-radius)/size);j<=Math.floor((p[1]+radius)/size);j++){
      for(const e of world.at(i,j).edges){
        if(seen.has(e))continue
        seen.add(e)
        if(distance(p,nearest(...p,e.a,e.b))>radius+16)continue
        if(publicPath(e.r)){
          result.push(e,...broadWalk(world,e))
          if(e.r.footway==='sidewalk'){
            let recovery=kerbs.get(e)
            if(!recovery){
              recovery=displacedWalks(world,e).flatMap(b=>strip([b.a,b.b],b.width,'verge'))
              kerbs.set(e,recovery)
            }
            result.push(...recovery)
          }
        }else if(unlined.has(e.r.id)&&e.r.w>5&&!local.has(e.r)){
          const r=e.r
          local.add(r)
          if(!blocks.has(r))blocks.set(r,[-1,1].flatMap(d=>strip(blockSidewalk(r,d),1.56,'block')))
          result.push(...blocks.get(r)!)
        }else result.push(...sides(world,e))
      }
    }
  }
  if(p[0]>-2130-radius&&p[0]<-1370+radius&&p[1]>-2460-radius&&p[1]<-1320+radius)
    result.push(...damFootPaths(world).filter(e=>distance(p,nearest(...p,e.a,e.b))<=radius+16))
  for(const line of bazaarAisles(world,p,radius)){
    if(!aisles.has(line))aisles.set(line,strip(line,3,'market'))
    result.push(...aisles.get(line)!)
  }
  if(Math.hypot(...p)<radius+298){
    if(!yards.has(world))yards.set(world,[
      ...[gateWalk,insideWalk,...courtPaths].flatMap(v=>strip(v,1.4,'courtyard')),
      ...neighbourWalks(world).flatMap(v=>strip(v.p,v.width,'courtyard'))
    ])
    result.push(...yards.get(world)!)
  }
  return result
}

export function sample({edge:e,at}:Step):Point{
  return [e.a[0]+(e.b[0]-e.a[0])*at/e.len,e.a[1]+(e.b[1]-e.a[1])*at/e.len]
}
export const heading=({edge:e,sign}:Step)=>Math.atan2((e.b[0]-e.a[0])*sign,(e.b[1]-e.a[1])*sign)

function clearOfTraffic(w:World,x:number,z:number,spare=0){
  for(const e of w.near(x,z).edges){
    if(!isDrive(e.r)&&!isRail(e.r)||e.r.bridge)continue
    const [a,b]=nearest(x,z,e.a,e.b)
    if((x-a)**2+(z-b)**2<(e.r.w*.5+.58+spare)**2)return false
  }
  return true
}

// Use the same permanent obstacles for movement and stop approaches.
export function clearFootway(w:World,x:number,z:number,spare=0){
  return !w.wall(x,z,.35+spare)&&!w.wet(x,z)&&clearOfTraffic(w,x,z,spare)
}

function entersTraffic(world:World,step:Step){
  const tip=sample({...step,at:step.at+step.sign*Math.min(2.5,step.edge.len)})
  return !clearOfTraffic(world,...tip)
}

function clearTurn(world:World,step:Step){
  if(step.edge.len<4)return false
  let y=world.ground(...sample(step))
  for(let i=1;i<=20;i++){
    const p=sample({...step,at:step.at+step.sign*i*.2})
    const h=world.ground(...p)
    if(!clearFootway(world,...p)||Math.abs(h-y)>.18)return false
    y=h
  }
  return true
}

// Inside a bend the two offset lines overlap, outside it they separate.
// Cut back both by two metres and walk the chord in either direction.
// Never connect across a road boundary, a missing band or a sharp corner.
const cut=2
function bend(e:FootEdge,sign:number){
  const side=verges.get(e)
  if(!side)return
  const forward=sign===1,key=forward?'after':'before'
  if(side[key]!==undefined)return side[key]
  side[key]=null
  const {world,road}=side,p=forward?road.b:road.a
  const next=world.near(...p).edges.find(o=>o.r===road.r&&
    (forward?o.a===p&&o.start>road.start:o.b===p&&o.start<road.start))
  if(!next||next.len<9)return
  const other=sides(world,next).find(o=>verges.has(o)&&
    distance(forward?e.b:e.a,forward?o.a:o.b)<e.r.w)
  if(!other)return
  const from=forward?e:other,to=forward?other:e
  const back={edge:from,sign:-1,at:from.len-cut},ahead={edge:to,sign:1,at:cut}
  if(Math.cos(heading(ahead)-heading(back))>-.94)return
  const a=sample(back),b=sample(ahead),len=distance(a,b)
  // Each painted strip has round caps. If the midpoint fits on both,
  // each half of the chord has room for the entire walking radius.
  const mid:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2]
  for(const edge of [from,to]){
    if(distance(mid,nearest(...mid,edge.a,edge.b))+.35>edge.r.w/2)return
  }
  const n=Math.ceil(len/.2)
  let y=world.ground(...a)
  for(let i=0;i<=n;i++){
    const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n
    const h=world.ground(x,z)
    if(!clearFootway(world,x,z,.03)||Math.abs(h-y)>.16)return
    y=h
  }
  if(!clearTurn(world,back)||!clearTurn(world,ahead))return
  const link:FootEdge={a,b,len,r:from.r,start:0,total:len,source:'verge'}
  bends.set(link,{from,to})
  verges.get(from)!.after=verges.get(to)!.before=link
  return link
}

// Steering recentres before the next edge. Only the last three metres
// affect its lateral limit or eligibility to step aside for a car.
export function cornerDistance({edge,sign,at}:Step){
  const left=sign===1?edge.len-at:at
  return edge.source==='verge'&&left>=cut-1e-8&&left<=cut+3&&bend(edge,sign)?Math.max(0,left-cut):left
}

// Simplifying a straight footway can remove a T junction from its middle.
// Only recover a real path end on a single transverse strip within the
// map's centimetre precision. A nearby crossing in projection isn't enough.
const starts=new WeakMap<Edge,Step|null>(),ends=new WeakMap<Edge,Step|null>()
const receiving=new WeakMap<FootEdge,Edge>()
function tee(world:World,e:Edge,p:Point,sign:number):Step|undefined{
  if(e.len<5||e.r.id<=0||!publicPath(e.r)||p!==(sign===1?e.r.p.at(-1):e.r.p[0]))return
  const tips=sign===1?ends:starts,known=tips.get(e)
  if(known!==undefined)return known?{...known}:undefined
  tips.set(e,null)
  let target:Edge|undefined,at=0
  for(const o of world.near(...p).edges){
    if(o===e)continue
    const hit=nearest(...p,o.a,o.b),gap=distance(p,hit)
    // Stay outside junction approaches even if both paths look clear.
    if((o.r.bridge||isDrive(o.r)||isRail(o.r))&&gap<o.r.w/2+8)return
    if(gap>=.25)continue
    if(target||gap>.01||o.r.id<=0||o.r.id===e.r.id||!publicPath(o.r))return
    at=distance(o.a,hit)
    if(at<5||distance(hit,o.b)<5)return
    target=o
  }
  if(!target||world.wall(...p,6)||world.wet(...p))return
  const dot=sign*((e.b[0]-e.a[0])*(target.b[0]-target.a[0])+(e.b[1]-e.a[1])*(target.b[1]-target.a[1]))/(e.len*target.len)
  if(Math.abs(dot)>.6)return
  // Both arms must be on the same clear, continuous walking surface.
  const clearRun=(q:Point,metres:number)=>{
    const n=distance(p,q),steps=Math.floor(Math.min(n,metres)*5)
    let y=world.ground(...p)
    for(let i=1;i<=steps;i++){
      const x=p[0]+(q[0]-p[0])*i*.2/n,z=p[1]+(q[1]-p[1])*i*.2/n
      const h=world.ground(x,z)
      if(!clearFootway(world,x,z,.05)||Math.abs(h-y)>.1)return (i-1)*.2
      y=h
    }
    return Infinity
  }
  const left=clearRun(target.a,12),right=clearRun(target.b,12)
  if(Math.min(left,right,clearRun(sign===1?e.a:e.b,5))<5)return
  // Take the shallower turn unless it soon hits an obstacle. Retain a
  // reversible angle and start the receiving segment exactly at the tip.
  const forward=right===left||Math.abs(dot)>.45?dot>=0:right>left
  const a=forward?p:target.a,b=forward?target.b:p,len=distance(a,b)
  const edge={...target,a,b,len,start:target.start+(forward?at:0)}
  const step={edge,sign:forward?1:-1,at:forward?0:len}
  receiving.set(edge,target)
  tips.set(e,step)
  return {...step}
}

function chooseNext(world:World,w:Step){
  const e=w.edge,p=w.sign===1?e.b:e.a,angle=heading(w)
  if(e.access)return w.sign===1?{...e.access}:e.back&&{...e.back}
  if(e.source==='verge'){
    const link=bends.get(e)
    if(link)return w.sign===1?{edge:link.to,sign:1,at:cut}:{edge:link.from,sign:-1,at:link.from.len-cut}
  }
  let best=-.5,found:Step|undefined,others:{step:Step;score:number}[]|undefined
  // Shared vertices always take priority over an inferred junction.
  for(const edge of e.chain??world.near(...p).edges){
    if(edge===e||!publicPath(edge.r))continue
    const sign=edge.a[0]===p[0]&&edge.a[1]===p[1]?1:edge.b[0]===p[0]&&edge.b[1]===p[1]?-1:0
    if(!sign)continue
    const step={edge,sign,at:sign===1?0:edge.len}
    const score=Math.cos(heading(step)-angle)+(edge.r===e.r?.3:0)
    if(score<=-.5)continue
    if(found&&!e.chain){
      others??=[]
      others.push(score>best?{step:found,score:best}:{step,score})
    }
    if(score>best){best=score;found=step}
  }
  // A mapped path can carry straight on into a traffic lane. Probe only
  // at forks, and examine other arms only when the preferred one is blocked.
  if(found&&others&&entersTraffic(world,found)&&clearFootway(world,...p)){
    // Both arms of a path through a median may lie in traffic. Only turn
    // pedestrians arriving from the pavement.
    const back={edge:e,sign:-w.sign,at:w.sign===1?e.len:0}
    if(!entersTraffic(world,back)){
      others.sort((a,b)=>b.score-a.score)
      for(const {step} of others)if(clearTurn(world,step))return step
    }
  }
  if(!found&&!e.chain&&!e.source&&!e.crossing&&!e.fromDoor)return tee(world,receiving.get(e)??e,p,w.sign)
  return found
}
export function advance(world:World,w:Step,metres:number):Step|undefined{
  let next:Step={edge:w.edge,sign:w.sign,at:w.at}
  while(metres>0){
    const left=next.sign===1?next.edge.len-next.at:next.at
    if(next.edge.source==='verge'&&left>=cut-1e-8&&left<metres+cut){
      const link=bend(next.edge,next.sign)
      if(link){
        metres-=Math.max(0,left-cut)
        next={edge:link,sign:next.sign,at:next.sign===1?0:link.len}
        continue
      }
    }
    if(left>=metres){
      next.at+=metres*next.sign
      break
    }
    const onward=chooseNext(world,next)
    if(!onward)return
    next=onward
    metres-=left
  }
  return next
}

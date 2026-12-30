import {streetEntries} from './stalevarivApproaches.ts'
import {shopObstruction} from './shopContacts.ts'
import {distance,inArea,isDrive,isRail,key,nearest,size,type Cell,type World} from './geography.ts'
import {pavement} from './pavement.ts'
import {looseRoad} from './roadFinish.ts'
import {closeRoads} from './paths.ts'
import {pavedFronts,shopDoor,visibleFronts,walls} from './storefronts.ts'
import {pavedRuns} from './retail.ts'
import {prospectBays} from './prospectBays.ts'
import {hasRetailWall} from './sobornyiPlan.ts'
import type {Building,Point} from './types.ts'

type Connector={from:Point;to:Point;kind:'path'|'margin'|'service';source:number}
type Apron={x:number;z:number;angle:number;start:number;width:number;depth:number;finish?:string;link?:Connector}
const plots=new WeakMap<Building,Apron[]>()
const pages=new WeakMap<Cell,Apron[]>()
const sensitive=new Set(['water','parking','pitch','grass','flowerbed','forest','wood','sand','playground'])
const custom=new Set([47497952,312042971,92417267,680080215,60908531,112577435])
const lip=2.73

function clear(w:World,a:Point,b:Point,width:number,service?:number){
  const n=Math.ceil(distance(a,b)/.26)
  let height=w.height(...a)
  for(let i=0;i<=n;i++){
    const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n
    const h=w.height(x,z)
    if(Math.abs(height-h)>.064||w.wall(x,z,width*.5)||w.wet(x,z))return false
    height=h
    const c=w.near(x,z)
    if(c.areas.some(s=>sensitive.has(s.type)&&inArea(x,z,s)))return false
    if(c.covers.some(s=>(s.kind==='pitch'||s.kind==='playground')&&inArea(x,z,{type:s.kind,p:s.p})))return false
    if(c.items.some(s=>s.type==='tree'&&distance(s.p,[x,z])<width/2+.25))return false
    if(c.treeRows?.some(r=>r.stems.some(([u,v])=>Math.hypot(x-u,z-v)<width/2+.25)))return false
    for(const e of c.edges){
      if(e.r.bridge)continue
      if(!isDrive(e.r)&&!isRail(e.r)){
        if(looseRoad(e.r)&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w*.5+.15)return false
        continue
      }
      const d=distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2
      if(d<(e.r.id===service?-.45:width*.5+.08))return false
    }
  }
  return true
}

// Project from the step, not the building centre. Stop at the near edge
// of a wide band: two sidewalk margins can share a road centreline.
function connect(w:World,from:Point,angle:number,source:number,width:number,reach=16.5):Apron|undefined{
  const c=w.near(...from),plan=pavement(w,c)
  const choices:{to:Point;a:Point;b:Point;score:number;kind:Connector['kind'];service?:number;finish?:string}[]=[]
  const u=Math.cos(angle),v=Math.sin(angle)
  // A door already on a pavement needs no second branch through the lawn.
  if([...plan.walks,...plan.margins].some(m=>distance(from,nearest(...from,m.a,m.b))<=m.width/2))return
  function target(a:Point,b:Point,span:number,kind:Connector['kind'],finish?:string,service?:number){
    const q=nearest(...from,a,b),dx=q[0]-from[0],dz=q[1]-from[1]
    const d=Math.hypot(dx,dz),gap=d-span/2
    if(gap>reach||(gap>0&&dz*u-dx*v<d*.34)||d<.01)return
    const t=Math.max(0,gap+Math.min(.36,span*.45))/d
    const to:Point=[from[0]+dx*t,from[1]+dz*t]
    const score=gap<=0?-1:gap+.22*Math.abs(dx*u+dz*v)+(kind==='service'?2:0)
    choices.push({to,a,b,score,kind,finish,service})
  }
  for(const p of plan.walks)target(p.a,p.b,p.width,'path',p.finish)
  for(const p of plan.margins)target(p.a,p.b,p.width,'margin')
  for(const {a,b,r} of c.edges){
    if(r.bridge||r.footway||looseRoad(r)||closeRoads.has(r.id))continue
    if(r.type==='pedestrian'||r.type==='footway'||r.type==='path')target(a,b,r.w,'path',r.surface==='paving_stones'?'#0000ff':undefined)
    if(r.type==='service')target(a,b,r.w,'service',undefined,r.id)
  }
  // Map order breaks ties so a worker producing an adjacent page chooses
  // the same endpoint. Reject blocked cuts rather than painting through a fence.
  choices.sort((a,b)=>a.score-b.score)
  for(const {to,kind,finish,service,a,b} of choices){
    const depth=distance(from,to)
    if(depth<.55)return
    if(!clear(w,from,to,width,service))continue
    function lane(p:Point,q:Point):Apron{
      const theta=Math.atan2(p[0]-q[0],q[1]-p[1])
      return {x:p[0],z:p[1],angle:theta,start:-width/2,width,depth:distance(p,q),finish,link:{from:p,to:q,kind,source}}
    }
    if(!shopObstruction(w,from,to))return lane(from,to)
    // A seat may block the perpendicular route. Slide the landing along
    // the same pavement, keeping the start inside the shop's own apron.
    const length=distance(a,b)
    if(length<.01)continue
    const tx=(b[0]-a[0])/length,tz=(b[1]-a[1])/length
    const along=(to[0]-a[0])*tx+(to[1]-a[1])*tz
    for(const offset of [0,.78,-.78,1.35,1.89,2.36]){
      const p:Point=[from[0]+u*offset,from[1]+v*offset]
      // Slide both ends together where possible. A diagonal shortcut can cross the
      // raised edge of an adjacent entrance walk instead of following its paving.
      const shift=offset*(u*tx+v*tz)
      const steps=[0,1.31,-1.31,2.28,-2.28,3.48,-3.48]
      if(offset&&c.walks.some(d=>d.to&&distance(p,nearest(...p,d.p,d.to))<1))steps.sort((a,b)=>Math.abs(a-shift)-Math.abs(b-shift))
      for(const step of steps){
        if(along+step<0||along+step>length)continue
        const q:Point=[to[0]+tx*step,to[1]+tz*step]
        if(distance(p,q)>reach+.36||shopObstruction(w,p,q)||!clear(w,p,q,width,service))continue
        return lane(p,q)
      }
    }
  }
}

export function shopPaving(w:World,b:Building):Apron[]{
  const ready=plots.get(b)
  if(ready)return ready
  const fronts=pavedFronts(b)
  const street=streetEntries.get(b.id)
  if(!fronts&&!street)return []
  const visible=visibleFronts(b)
  const result:Apron[]=[]
  // Reserve a positive range above OSM IDs for photographed doors without
  // a node. A single building can have several, even on the same wall.
  let unmapped=2**48+b.id*1024
  const hand=custom.has(b.id)||hasRetailWall(b.id)
  for(const {a,end,length} of walls(b)){
    const shops=fronts?.get(a)
    if(!shops&&(!street||a!==b.p[street.edge]))continue
    const angle=Math.atan2(end[1]-a[1],end[0]-a[0]),u=Math.cos(angle),v=Math.sin(angle)
    const add=(start:number,width:number,depth:number,finish?:string)=>result.push({x:a[0],z:a[1],angle,start,width,depth,finish})
    if(street&&a===b.p[street.edge]){
      const [start,stop]=street.span
      add(start*length,(stop-start)*length,lip)
      for(const [i,at] of street.doors.entries()){
        const from:Point=[a[0]+u*at*length-v*2.25,a[1]+v*at*length+u*2.25]
        const lane=connect(w,from,angle,-(b.id*64+32+i),2.04)
        if(lane)result.push(lane)
      }
    }
    if(!shops)continue
    const runs=pavedRuns(shops)
    for(const [run,[start,end]] of runs.entries()){
      add(start,end-start,lip)
      // A row of unsigned bays still needs a way in across the lawn
      // (Sobornyi 141, 230, 187 in 2009–2015 photos), set back up to 36 m.
      if(hand||!prospectBays.get(b)?.has(a))continue
      const mid=(start+end)/2,lane=connect(w,[a[0]+u*mid-v*2.25,a[1]+v*mid+u*2.25],angle,-(b.id*64+walls(b).findIndex(x=>x.a===a)*4+run),1.78,36)
      if(lane)result.push(lane)
    }
    // A lone unsigned bay is paved like a run.
    if(!hand)for(const bay of prospectBays.get(b)?.get(a)??[])
      if(!runs.some(([s,e])=>bay.center>=s&&bay.center<=e))add(bay.center-bay.width/2-.225,bay.width+.45,lip)
    if(shops.length>1&&b.id===47497952&&a===b.p[0])add(0,length,5.6)
    for(const shop of visible?.get(a)??[]){
      const source='id' in shop.source?shop.source.id:shop.source.node??unmapped++
      const door=b.id===194517341?shop.center:shopDoor(shop),width=shop.width+.45
      const p:Point=[a[0]+u*door,a[1]+v*door]
      // Preserve the walkways of hand-built arcades and period models.
      if(hand){
        add(shop.center-width*.5,width,lip)
        const h=w.street(...p)
        if(h.edge&&h.d<11)add(door-.8,1.53,h.d)
        continue
      }
      const tiled=source===8374415744||source===6635909072
      const pad=tiled?3.62:lip
      add(shop.center-width*.5,width,pad,tiled?'#ff0000':undefined)
      const from:Point=[p[0]-v*2.25,p[1]+u*2.25]
      const lane=connect(w,from,angle,source,tiled?2.35:1.78)
      if(lane)result.push(lane)
    }
  }
  plots.set(b,result)
  return result
}

// The wall index only has a 3 m halo. Replay each crossing strip on both
// cells and in the 1 m texture gutters, even if the wall belongs to neither.
export function shopPlots(w:World,c:Cell){
  const cached=pages.get(c)
  if(cached)return cached
  const result:Apron[]=[],seen=new Set<Building>()
  for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++){
    for(const b of w.cells.get(key(i,j))?.walls??[]){
      if(seen.has(b))continue
      seen.add(b)
      for(const p of shopPaving(w,b)){
        const u=Math.cos(p.angle),v=Math.sin(p.angle),t=p.start+p.width/2
        const x=p.x+u*t-v*p.depth/2,z=p.z+v*t+u*p.depth/2
        const mx=(Math.abs(u)*p.width+Math.abs(v)*p.depth)/2+1.1,mz=(Math.abs(v)*p.width+Math.abs(u)*p.depth)/2+1.1
        if(Math.abs(x-(c.i+.5)*size)<size/2+mx&&Math.abs(z-(c.j+.5)*size)<size/2+mz)result.push(p)
      }
    }
  }
  pages.set(c,result)
  return result
}

export function onShopPlot(plots:Apron[],x:number,z:number){
  return plots.some(p=>{
    const u=Math.cos(p.angle),v=Math.sin(p.angle),dx=x-p.x,dz=z-p.z
    const t=u*dx+v*dz-p.start,d=u*dz-v*dx
    return t>-.15&&t<p.width+.15&&d>-.15&&d<p.depth+.15
  })
}

export function paintShops(g:CanvasRenderingContext2D,w:World,c:Cell,lod:number,wear=false){
  const plots=shopPlots(w,c)
  // Paint approaches first so their finish never cuts into a tiled landing.
  for(const link of [true,false])for(const p of plots){
    if(!!p.link!==link||wear&&!p.finish)continue
    g.save()
    g.translate(p.x,p.z);g.rotate(p.angle)
    g.fillStyle=wear?p.finish!:link?'#0015c3':'#0000da'
    g.fillRect(p.start,0,p.width,p.depth)
    if(!wear&&link&&lod===0){
      for(const t of [p.start,p.start+p.width-.12]){
        g.fillStyle='#00117e';g.fillRect(t,0,.12,p.depth-.34)
        g.fillStyle='#0020c4';g.fillRect(t+.026,0,.07,p.depth-.34)
      }
      if(!p.finish||p.finish==='#000000')for(let d=1.61;d<p.depth-.46;d+=1.52){
        g.fillStyle='#000d83';g.fillRect(p.start+.12,d,p.width-.24,.069)
        g.fillStyle='#0014dc';g.fillRect(p.start+.12,d+.069,p.width-.24,.077)
      }
    }
    g.restore()
  }
}

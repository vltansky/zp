import {DamageScene} from '../src/damageScene.ts'
import {pageProps} from '../src/damageParts.ts'
import {lockFloor} from '../src/lockPlan.ts'
import {World,isDrive,isRail,key,size,inside,nearest} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {street,type Blocker} from '../src/street.ts'
import {enclosures} from '../src/enclosures.ts'
import {courtyard} from '../src/courtyard.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {Climb} from '../src/fenceClimb.ts'
import {blockAt,overlapsBlock} from '../src/blockContact.ts'
import {LooseCars,released} from '../src/looseCars.ts'
import {targetAt} from '../src/contactTargets.ts'
import {detailBlocked} from '../src/mapDetail.ts'
import {carBlocked} from '../src/parking.ts'
import {guardBlocked} from '../src/bridgeGuards.ts'
import {railBlocked} from '../src/railCollision.ts'
import {arrivalSpot} from '../src/arrivalSpot.ts'
import {damWalks} from '../src/dniproHesPlan.ts'
import type {District} from '../src/stream.ts'
import type {City,Place,Point,Road} from '../src/types.ts'

// The page side of qa/roam.mjs: the game's own world, collision and player
// with nothing drawn, so a robot covers the whole city in about a minute.
// Traffic and pedestrians are left out. They move on, a wall does not.

export type Fault={kind:string;mode:'drive'|'walk';road?:number;type?:string;at:Point;y:number;why:string;metres?:number}
type Source='street'|'enclosures'|'courtyard'
const distSegSq=(x:number,z:number,a:Point,b:Point)=>{const [u,v]=nearest(x,z,a,b);return (x-u)**2+(z-v)**2}
const step=1,lane=.25,dt=1/30

export class Robot{
  world:World
  player:Player
  faults:Fault[]=[]
  metres={drive:0,walk:0}
  private damage=new DamageScene(()=>{})
  private unmount:(()=>void)[]=[]
  private pages=new Map<number,{blocks:Blocker[]}>()
  private sources=new WeakMap<Blocker,Source>()
  private landmark:ReturnType<typeof buildLandmarkObstacles>
  private loose:LooseCars
  constructor(city:City){
    const w=this.world=new World(city),p=this.player=new Player(w)
    this.landmark=buildLandmarkObstacles(w.city)
    const district={pages:this.pages,damage:this.damage} as unknown as District
    const fixed=(x:number,z:number,r:number)=>this.block(x,z,r)||this.landmark(x,z,r,w.ground(x,z))
    this.loose=new LooseCars(w,fixed,(x,z,r,except)=>targetAt(w,district,[],x,z,r,movers,except))
    const movers={shove:()=>{},loose:this.loose}
    p.obstacle=(x,z,r,_moving,climb)=>this.block(x,z,r,climb)||this.landmark(x,z,r,p.y,climb)||this.loose.obstacle(x,z,r)
    p.vehicleTarget=(x,z,r)=>targetAt(w,district,[],x,z,r,movers)
  }
  // The blocks a street page would hold, built the way District.assemble does.
  private page(i:number,j:number){
    const k=key(i,j)
    if(this.pages.has(k))return
    const cell=this.world.cells.get(k),blocks:Blocker[]=[]
    this.pages.set(k,{blocks})
    if(!cell)return
    const tag=(source:Source,build:()=>void)=>{
      const n=blocks.length
      build()
      for(let b=n;b<blocks.length;b++)this.sources.set(blocks[b],source)
    }
    tag('street',()=>{
      const build=street(this.world,cell,0,blocks,[])
      let step=build.next()
      while(!step.done)step=build.next()
      // Keep the playable collision and panel ownership, but a headless
      // survey must not retain every instance buffer along the route.
      for(const prop of pageProps.get(step.value)??[])prop.parts.length=0
      this.unmount.push(this.damage.mount(step.value))
    })
    tag('enclosures',()=>enclosures(this.world,cell,0,blocks))
    tag('courtyard',()=>courtyard(this.world,cell,0,blocks))
  }
  private block(x:number,z:number,r:number,climb?:Climb){
    const m=r+2.8
    for(let i=Math.floor((x-m)/size);i<=Math.floor((x+m)/size);i++)
      for(let j=Math.floor((z-m)/size);j<=Math.floor((z+m)/size);j++)this.page(i,j)
    return overlapsBlock(this.pages,x,z,r,climb)
  }
  // Names the first thing that stops a probe, in the order Player.free asks.
  blame(x:number,z:number,r:number):string|undefined{
    const w=this.world,p=this.player,c=w.near(x,z),actor=true
    const floor=w.crossingAt(x,z)?.floor(x,z,p.y),y=floor??w.ground(x,z,p.y,p.drive)
    if(!w.wall(x,z,r,floor,actor,y)){
      if(this.block(x,z,r)){
        const b=blockAt(this.pages,x,z,r)!
        return 'block '+this.sources.get(b)+' r'+b[2]+(b[4]?' parked car':'')+' @'+b[0].toFixed(1)+','+b[1].toFixed(1)
      }
      if(this.landmark(x,z,r,p.y))return 'landmark'
      if(this.loose.obstacle(x,z,r))return 'pushed car'
      if(w.crossingAt(x,z)?.blocked(x,z,r,p.drive,p.y))return 'bridge rail'
      return w.wet(x,z)?'water':undefined
    }
    const [l,t,right,b]=w.city.bounds
    if(x<l+1||x>right-1||z<t+1||z>b-1)return 'map edge'
    const solid=c.solids.find(d=>detailBlocked(d,x,z,r))
    if(solid)return 'detail '+solid.kind+(solid.fenceType?'/'+solid.fenceType:'')+' '+solid.id
    if(c.parked.some(car=>carBlocked(car,x,z,r)))return 'parked car'
    const near=(p:Point[])=>inside(x,z,p)||p.some((a,i)=>distSegSq(x,z,a,p[(i+1)%p.length])<r*r)
    const wall=c.walls.find(v=>near(v.p))
    if(wall)return 'building '+wall.id
    if(c.railEdges&&railBlocked(w,c.railEdges,x,z,r,y,actor))return 'rail embankment'
    if(c.guardEdges&&guardBlocked(w,c.guardEdges,x,z,r,y))return 'deck guard'
    if(c.boulders?.some(s=>Math.hypot(s.x-x,s.z-z)<s.r*.76+r))return 'boulder'
    if(c.walks.some(d=>d.posts?.some(p=>Math.hypot(p[0]-x,p[1]-z)<r+.06)||d.rails?.some(([p,q])=>distSegSq(x,z,p,q)<(r+.03)**2)))return 'porch rail'
    return 'steps or planter'
  }
  private why(x:number,z:number,yaw:number,drive:boolean){
    for(const off of drive?[0,1.17,-1.17]:[0]){
      const cause=this.blame(x+Math.sin(yaw)*off,z-Math.cos(yaw)*off,drive?.93:.32)
      if(cause)return cause
    }
    return 'nothing'
  }
  private fault(kind:string,road:Road|undefined,x:number,z:number,why:string,metres?:number,area?:number){
    this.faults.push({kind,mode:this.player.drive?'drive':'walk',road:road?.id,type:road?.type,
      at:[Math.round(x*100)/100,Math.round(z*100)/100],y:Math.round(this.player.y*100)/100,why,metres,area})
  }
  private stations(p:Point[]){
    const out:{x:number;z:number;yaw:number;s:number}[]=[]
    let s=0,next=0
    for(let i=1;i<p.length;i++){
      const [a,b]=[p[i-1],p[i]],len=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(b[0]-a[0],a[1]-b[1])
      for(;next<=s+len&&len;next+=step){
        const t=(next-s)/len
        out.push({x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,yaw,s:next})
      }
      s+=len
    }
    return out
  }
  // Every run starts from rest, with nothing left of the last one.
  private fresh(drive:boolean){
    const p=this.player as unknown as {resetHandling:()=>void}
    p.resetHandling()
    released.clear()
    Object.assign(this.player,{drive,passage:undefined,belowStreet:false,speed:0,side:0,steer:0,vertical:0})
  }
  // Follow one mapped way: first look for a gap at every metre across its
  // whole width, then send the player through that gap with real controls.
  way(road:Road,reverse=false){
    const p=this.player,w=this.world,drive=isDrive(road)
    const line=this.stations(reverse?road.p.slice().reverse():road.p)
    if(line.length<4)return
    this.fresh(drive)
    // Pavements stay walkable beside their line, a carriageway ends at its kerb.
    const half=drive?Math.max(0,road.w/2-.7):Math.max(1.2,road.w/2)
    const n=Math.floor(half/lane),count=2*n+1
    const wish=drive&&!road.oneway&&road.w>=5.5?road.w*.25:0
    const levels:number[]=[],open:Uint8Array[]=[]
    let y=w.ground(line[0].x,line[0].z,undefined,drive)
    for(const s of line){
      y=w.ground(s.x,s.z,y,drive);p.y=y;levels.push(y)
      const row=new Uint8Array(count)
      for(let k=0;k<count;k++){
        const o=(k-n)*lane
        row[k]=Number(p.free(s.x+Math.cos(s.yaw)*o,s.z+Math.sin(s.yaw)*o,drive,s.yaw,true))
      }
      open.push(row)
    }
    // Cheapest line through the open cells, near the lane and without swerves.
    const cost=(k:number)=>Math.abs((k-n)*lane-wish)
    let from=0
    while(from<line.length){
      while(from<line.length&&!open[from].some(Boolean))from++
      if(from>=line.length)break
      let best=open[from].reduce<number[]>((a,v,k)=>{a.push(v?cost(k):Infinity);return a},[])
      const back:Int16Array[]=[]
      let to=from
      while(to+1<line.length){
        const next=new Array<number>(count).fill(Infinity),came=new Int16Array(count).fill(-1)
        for(let k=0;k<count;k++)if(open[to+1][k])for(let q=Math.max(0,k-2);q<=Math.min(count-1,k+2);q++){
          const v=best[q]+cost(k)+Math.abs(k-q)*.6
          if(v<next[k]){next[k]=v;came[k]=q}
        }
        if(!next.some(Number.isFinite))break
        back.push(came);best=next;to++
      }
      let k=best.indexOf(Math.min(...best))
      const path:Point[]=[]
      for(let i=to;i>=from;i--){
        const s=line[i],o=(k-n)*lane
        path.unshift([s.x+Math.cos(s.yaw)*o,s.z+Math.sin(s.yaw)*o])
        if(i>from)k=back[i-from-1][k]
      }
      if(to+1<line.length){
        const s=line[to+1]
        p.y=levels[to+1]
        let end=to+1
        while(end<line.length&&!open[end].some(Boolean))end++
        this.fault('blocked',road,s.x,s.z,this.why(s.x,s.z,s.yaw,drive),end-to-1)
      }
      if(path.length>3)this.follow(road,path,levels[from],drive)
      from=Math.max(to+1,from+1)
    }
    if(from>0&&!open[0].some(Boolean)){
      const end=open.findIndex(r=>r.some(Boolean)),s=line[0]
      p.y=levels[0]
      this.fault(end<0?'closed':'blocked',road,s.x,s.z,this.why(s.x,s.z,s.yaw,drive),end<0?line.length:end)
    }
  }
  private follow(road:Road,path:Point[],y:number,drive:boolean){
    const p=this.player,w=this.world
    const [a,b]=path
    this.fresh(drive)
    p.x=a[0];p.z=a[1];p.y=w.ground(a[0],a[1],y,drive);p.yaw=Math.atan2(b[0]-a[0],a[1]-b[1])
    let at=0,still=0,mark=0,time=0,falling=false
    const limit=path.length*(drive?1.2:2)+20
    while(at<path.length-2&&time<limit){
      const {x:px,z:pz,y:py}=p
      while(at<path.length-2&&Math.hypot(path[at][0]-px,path[at][1]-pz)<(drive?4:.9))at++
      const goal=path[Math.min(path.length-1,at+(drive?1:0))]
      const want=Math.atan2(goal[0]-px,pz-goal[1])
      const turn=Math.atan2(Math.sin(want-p.yaw),Math.cos(want-p.yaw))
      let rescued:unknown
      if(drive){
        const target=Math.max(3,11-Math.abs(turn)*16)
        rescued=p.tick(dt,p.speed<target?1:p.speed>target+2?-1:0,Math.max(-1,Math.min(1,turn*2.2)),false,false,false)
        this.loose.frame(p,dt)
      }else{
        p.yaw=want
        // A post on the line: step to one side, then to the other.
        rescued=p.tick(dt,1,still<.5?0:Math.floor(still)%2?1:-1,true,false,false)
      }
      time+=dt
      const moved=Math.hypot(p.x-px,p.z-pz)
      this.metres[drive?'drive':'walk']+=moved
      if(rescued||p.swim||(p as unknown as {sinking:number}).sinking){this.fault('sinks',road,p.x,p.z,'water');return}
      if(!p.passage){
        const drop=py-p.y
        if(drive&&drop>.35+moved*.8)this.fault('drops',road,p.x,p.z,'floor falls '+drop.toFixed(2)+' m')
        else if(-drop>.6+moved*1.1)this.fault('lifted',road,p.x,p.z,'floor rises '+(-drop).toFixed(2)+' m')
        else if(!drive&&p.vertical<-6&&!falling){falling=true;this.fault('falls',road,p.x,p.z,'in the air down a slope')}
        if(p.vertical===0)falling=false
        if(p.y<w.height(p.x,p.z)-1.2&&!w.crossingAt(p.x,p.z)){this.fault('under ground',road,p.x,p.z,(w.height(p.x,p.z)-p.y).toFixed(2)+' m below the surface');return}
      }
      if(at>mark){mark=at;still=0}else still+=dt
      if(still>(drive?5:3)){
        const why=this.why(p.x+Math.sin(p.yaw)*.25,p.z-Math.cos(p.yaw)*.25,p.yaw,drive)
        if(drive){
          const stuck=this.wedged()
          if(stuck)this.fault(stuck,road,p.x,p.z,why)
          else this.fault('snagged',road,px,pz,why)
        }else this.fault('snagged',road,p.x,p.z,why)
        return
      }
    }
  }
  // Try what a player would: both pedals with the wheel left, straight and
  // right, then the button that returns the car to the road.
  wedged():string|undefined{
    const p=this.player,{x,z}=p
    for(const f of [-1,1])for(const s of [0,1,-1]){
      for(let t=0;t<2.5;t+=dt){p.tick(dt,f,s,false,false,false);this.loose.frame(p,dt)}
      if(Math.hypot(p.x-x,p.z-z)>1.5)return
    }
    return p.recover()?'wedged':'trapped'
  }
  // The free ground around a pedestrian. A small closed pocket is a place
  // that can only be left through the map.
  pocket(x:number,z:number,y:number,most=350){
    const p=this.player,g=.4,seen=new Set<number>([0]),queue:[number,number,number][]=[[0,0,y]]
    const id=(i:number,j:number)=>i*4096+j
    for(let head=0;head<queue.length;head++){
      if(queue.length*g*g>most)return
      const [i,j,h]=queue[head]
      for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const u=i+di,v=j+dj
        if(seen.has(id(u,v)))continue
        const a=x+u*g,b=z+v*g
        p.y=h
        // Two probes a cell apart could straddle a thin rail.
        if(!p.free(a,b,false,0,true)||!p.free(a-di*g/2,b-dj*g/2,false,0,true))continue
        seen.add(id(u,v))
        queue.push([u,v,this.world.ground(a,b,h)])
      }
    }
    return queue.length*g*g
  }
  // Cross under a bridge at ground level from one side to the other. The
  // deck above must neither catch the traveller nor lift them.
  under(road:Road){
    const p=this.player,w=this.world
    // A dam is solid to its foot.
    if(w.damCrossings.has(road.id))return
    for(const s of this.stations(road.p).filter((_,i)=>i%12===6)){
      const u=Math.cos(s.yaw),v=Math.sin(s.yaw),half=road.w/2+9
      // At the locks the terrain is the bottom of the chamber, even under solid quays.
      const [x,z]=[s.x-u*half,s.z-v*half],low=lockFloor(x,z)??w.height(x,z)
      this.fresh(false)
      Object.assign(p,{x,z,y:low,yaw:s.yaw+Math.PI/2})
      const deck=w.ground(s.x,s.z)
      if(deck-low<4.5||deck-w.height(s.x,s.z)<4.5||w.wet(x,z,low)||!p.free(x,z))continue
      let still=0
      for(let t=0;t<half*2/4.6+8;t+=dt){
        const {x:px,z:pz,y:py}=p
        if(p.tick(dt,1,still<.5?0:Math.floor(still)%2?1:-1,true,false,false))break
        const moved=Math.hypot(p.x-px,p.z-pz)
        this.metres.walk+=moved
        if(p.y-py>1){this.fault('lifted',road,p.x,p.z,'from the ground onto a deck '+(p.y-py).toFixed(1)+' m up');break}
        const over=(p.x-s.x)*u+(p.z-s.z)*v
        if(over>half-1)break
        if(w.wet(p.x,p.z,p.y))break
        still=moved<.02?still+dt:still>0&&moved>.05&&Math.floor(still)===0?0:still
        if(still>4){
          const why=this.why(p.x+u*.25,p.z+v*.25,p.yaw,false)
          if(/rail|guard|nothing/.test(why))this.fault('fenced',road,p.x,p.z,why)
          break
        }
      }
    }
  }
  // Arrive at a point from the map, as a teleport does, and look for a way out.
  land(x:number,z:number){
    const p=this.player
    this.fresh(false)
    const spot=arrivalSpot(this.world,[x,z],false,(a,b,d,yaw)=>{p.y=this.world.ground(a,b);return p.free(a,b,d,yaw)})
    if(!spot){this.fault('no landing',undefined,x,z,'nothing free within reach');return}
    this.stand(spot.x,spot.z,'landing')
  }
  stand(x:number,z:number,what:string,y=this.world.ground(x,z)){
    const area=this.pocket(x,z,y)
    this.player.y=y
    if(area!==undefined)this.fault('pocket',undefined,x,z,what+' into '+area.toFixed(0)+' m²',undefined,area)
  }
  place(place:Place){
    this.player.place(place)
    const {x,z}=this.player
    if(!this.player.free(x,z))this.fault('no landing',undefined,x,z,place.id)
    else this.stand(x,z,place.id)
  }
  // Drive without looking: full throttle and a random wheel. Whatever it
  // hits, the car must come free again, and its driver must be able to walk off.
  wild(x:number,z:number,yaw:number,random:()=>number,seconds=14){
    const p=this.player
    this.fresh(true)
    p.x=x;p.z=z;p.yaw=yaw;p.y=this.world.ground(x,z,undefined,true)
    if(!p.free(x,z,true,yaw))return
    let s=0,turn=0,still=0
    for(let t=0;t<seconds;t+=dt){
      if(t>=turn){turn=t+.4+random()*1.2;s=random()*2-1}
      const {x:px,z:pz,y:py}=p
      if(p.tick(dt,1,s,false,false,false))return
      this.loose.frame(p,dt)
      const moved=Math.hypot(p.x-px,p.z-pz)
      this.metres.drive+=moved
      if(py-p.y>.6+moved*1.1)this.fault('drops',undefined,p.x,p.z,'floor falls '+(py-p.y).toFixed(2)+' m')
      still=moved<.01?still+dt:0
      if(still>1){
        const at=[p.x,p.z] as const,heading=p.yaw,why=this.why(p.x+Math.sin(p.yaw)*.25,p.z-Math.cos(p.yaw)*.25,p.yaw,true)
        const stuck=this.wedged()
        if(stuck){this.fault(stuck,undefined,at[0],at[1],why+' yaw '+heading.toFixed(2));return}
        still=0
      }
    }
    if((p as unknown as {bank?:unknown}).bank)return
    p.speed=0
    if(p.toggle()&&!p.drive){
      if(!p.free(p.x,p.z))this.fault('no landing',undefined,p.x,p.z,'stepping out of the car')
      else this.stand(p.x,p.z,'stepping out',p.y)
    }
  }
  forget(){
    for(const leave of this.unmount)leave()
    this.unmount.length=0
    this.damage.reset()
    this.pages.clear()
  }
}

const seeded=(seed:number)=>()=>{
  seed=seed+0x6D2B79F5|0
  let t=Math.imul(seed^seed>>>15,1|seed)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
}

// One worker's share: roads sorted into strips of the map, so neighbouring
// ways reuse the same pages.
export async function roam(city:City,share:number,shares:number,parts:string[]){
  const robot=new Robot(city),w=robot.world,rounds=parts.includes('wild')?2:0
  const cell=(r:Road)=>[Math.floor(r.p[0][0]/size/3),Math.floor(r.p[0][1]/size/3)] as const
  const roads=w.city.roads.filter(r=>!isRail(r)&&r.p.length>1&&!damWalks.has(r.id))
    .map(r=>({r,c:cell(r)})).sort((a,b)=>a.c[0]-b.c[0]||a.c[1]-b.c[1])
  // The dam's footways are drawn and walked as part of its deck.
  const total=roads.length,mine=roads.filter((_,i)=>Math.floor(i/40)%shares===share).map(o=>o.r)
  const random=seeded(share+1)
  let n=0
  for(const r of mine){
    if(isDrive(r)?parts.includes('drive'):parts.includes('walk')){
      robot.way(r)
      if(isDrive(r)&&!r.oneway&&r.w>=5.5)robot.way(r,true)
    }
    if(isDrive(r))for(let k=0;k<rounds;k++){
      const i=1+Math.floor(random()*(r.p.length-1)),[a,b]=[r.p[i-1],r.p[i]],t=random()
      robot.wild(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[0]-a[0],a[1]-b[1]),random)
    }
    if(r.bridge&&parts.includes('under'))robot.under(r)
    if(parts.includes('land')){
      const [x,z]=r.p[Math.floor(random()*r.p.length)]
      robot.land(x+(random()-.5)*90,z+(random()-.5)*90)
    }
    if(++n%40===0){robot.forget();await new Promise(r=>setTimeout(r))}
  }
  if(!share&&parts.includes('land'))for(const p of w.city.places)robot.place(p)
  return {faults:robot.faults,metres:robot.metres,ways:mine.length,total}
}

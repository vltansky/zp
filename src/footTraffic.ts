import {isDrive,isRail,random,nearest,type World} from './geography.ts'
import {footPaths,publicPath,type FootEdge} from './footPaths.ts'
import type {Point} from './types.ts'
import type {Player} from './motion.ts'

type Observer=Pick<Player,'x'|'z'|'drive'|'yaw'>
type Blocked=(x:number,z:number,r:number)=>boolean
type Step={edge:FootEdge;sign:number;at:number}
type Person=Step & {
  seed:number;x:number;z:number;y:number;heading:number;speed:number
  waiting?:number;rest:number;phase:number;metres:number;pause:number;scale:number;blend:number;cruise:number
}
export const pedestrianLimit=18
function sample({edge:e,at}:Step):Point{
  return [e.a[0]+(e.b[0]-e.a[0])*at/e.len,e.a[1]+(e.b[1]-e.a[1])*at/e.len]
}
const heading=({edge:e,sign}:Step)=>Math.atan2((e.b[0]-e.a[0])*sign,(e.b[1]-e.a[1])*sign)
function nearPlayer(p:Observer,x:number,z:number){
  const dx=x-p.x,dz=z-p.z
  if(!p.drive)return dx*dx+dz*dz<.96
  const t=Math.max(-1.45,Math.min(1.45,dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)))
  return (dx-t*Math.sin(p.yaw))**2+(dz+t*Math.cos(p.yaw))**2<2.6
}
function chooseNext(world:World,w:Step){
  const e=w.edge,p=w.sign===1?e.b:e.a,angle=heading(w)
  let best=-.5,found:Step|undefined
  // Only shared OSM vertices connect two segments. A line crossing
  // another in projection may lie beyond a fence or on a different level.
  for(const edge of e.chain??world.near(...p).edges){
    if(edge===e||!publicPath(edge.r))continue
    const sign=edge.a[0]===p[0]&&edge.a[1]===p[1]?1:edge.b[0]===p[0]&&edge.b[1]===p[1]?-1:0
    if(!sign)continue
    const step={edge,sign,at:sign===1?0:edge.len}
    const score=Math.cos(heading(step)-angle)+(edge.r===e.r?.3:0)
    if(score>best){best=score;found=step}
  }
  return found
}
function advance(world:World,w:Person,metres:number):Step|undefined{
  let next:Step={edge:w.edge,sign:w.sign,at:w.at}
  while(metres>0){
    const left=next.sign===1?next.edge.len-next.at:next.at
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

export class FootTraffic{
  people:Person[]=[]
  private world:World
  private blocked:Blocked
  private platforms:{x:number;z:number;angle:number;id:number}[]=[]
  private last:Point=[0,0]
  constructor(world:World,blocked:Blocked=()=>false){
    this.world=world;this.blocked=blocked
    for(const c of world.cells.values())for(const s of c.details){
      if(s.kind!=='bus_stop'||s.angle===undefined)continue
      const [x,z]=s.p[0]
      this.platforms.push({x,z,angle:s.angle,id:Number(s.id.slice(5))})
    }
  }
  reset(p:Observer){
    this.people=[]
    this.populate(p,7)
  }
  private clear(x:number,z:number,who?:Person){
    if(this.people.some(w=>w!==who&&(x-w.x)**2+(z-w.z)**2<.83**2))return false
    const world=this.world
    if(this.blocked(x,z,.35)||world.wall(x,z,.35)||world.wet(x,z))return false
    for(const e of world.near(x,z).edges){
      if(!isDrive(e.r)&&!isRail(e.r)||e.r.bridge)continue
      const [a,b]=nearest(x,z,e.a,e.b)
      if((x-a)**2+(z-b)**2<(e.r.w*.5+.58)**2)return false
    }
    return true
  }
  private populate(p:Observer,min:number){
    this.last=[p.x,p.z]
    const starts:{step:Step;seed:number;d:number;x:number;z:number;face?:number}[]=[]
    const radius=118
    const paths=footPaths(this.world,this.last,radius)
    // Project waiting spots onto walkable paths so people can leave by
    // the same continuous route. Never place a figure on a stop pole.
    for(const stop of this.platforms){
      if(Math.hypot(stop.x-p.x,stop.z-p.z)>radius)continue
      const {angle,id}=stop,u=Math.cos(angle),v=Math.sin(angle)
      for(const [i,along] of [-3.1,1.7].entries()){
        const seed=(id^Math.imul(i+1,0x85ebca6b))>>>0
        if(i&&seed%3===0)continue
        const a=stop.x+u*along,b=stop.z+v*along
        let best=6,step:Step|undefined
        for(const edge of paths){
          if(edge.total<9)continue
          const [x,z]=nearest(a,b,edge.a,edge.b)
          const gap=Math.hypot(x-a,z-b)
          if(gap>=best||Math.hypot(stop.x-x,stop.z-z)<1.1||!this.clear(x,z))continue
          best=gap
          step={edge,at:Math.hypot(x-edge.a[0],z-edge.a[1]),sign:seed%2?1:-1}
        }
        if(!step)continue
        const [x,z]=sample(step),d=Math.hypot(x-p.x,z-p.z)
        if(d>=min&&d<=radius)starts.push({step,x,z,d,seed,face:-angle+(random(seed)()-.5)*.95})
      }
    }
    for(const edge of paths){
      if(edge.total<9)continue
      const r=edge.r
      const spacing=edge.source==='block'?54:edge.source==='verge'?77:edge.source==='courtyard'?42:
        r.type==='path'?110:r.type==='pedestrian'?21:r.footway==='sidewalk'?31:53
      const phase=random(r.id)()*spacing
      // Seed by distance along the entire way. Additional OSM vertices
      // or an adjacent streamed cell must not multiply the population.
      for(let k=Math.ceil((edge.start-phase)/spacing);;k++){
        const at=k*spacing+phase-edge.start
        if(at>=edge.len)break
        const seed=(r.id^Math.imul(k,0x9e3779b9))>>>0
        const step={edge,at,sign:random(seed^271)()>.5?1:-1}
        const [x,z]=sample(step),d=Math.hypot(x-p.x,z-p.z)
        if(d>=min&&d<=radius)starts.push({step,seed,d,x,z})
      }
    }
    starts.sort((a,b)=>a.d-b.d||a.seed-b.seed)
    for(const {step,seed,x,z,face} of starts){
      if(this.people.length>=pedestrianLimit)break
      if(this.people.some(w=>w.seed===seed||(x-w.x)**2+(z-w.z)**2<(face===undefined?4.5:1.75)**2)||!this.clear(x,z))continue
      const rnd=random(seed^9517)
      const w:Person={...step,seed,x,z,y:this.world.ground(x,z),heading:heading(step),
        speed:0,phase:rnd(),rest:random(seed^3781)(),metres:0,pause:0,scale:.91+rnd()*.148,blend:1,cruise:1.03+rnd()*.54}
      // Reject slivers of footway trapped between parked cars or railings.
      for(let n=0;n<2;n++){
        const ahead=advance(this.world,w,2.5)
        if(ahead&&this.clear(...sample(ahead))){
          w.heading=face??heading(w)
          if(face===undefined)w.speed=w.cruise
          else {w.waiting=7+rnd()*11;w.blend=0}
          this.people.push(w)
          break
        }
        w.sign*=-1
      }
    }
  }
  obstacle(x:number,z:number,r:number){
    return this.people.some(w=>(w.x-x)**2+(w.z-z)**2<(r+.31)**2)
  }
  frame(p:Observer,dt:number){
    // Refill at the edge of the walking area. Let people behind the
    // player retire sooner so a long drive cannot empty the next block.
    if(Math.hypot(p.x-this.last[0],p.z-this.last[1])>15){
      this.people=this.people.filter(w=>{
        const dx=w.x-p.x,dz=w.z-p.z
        const behind=dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)<-42
        return Math.hypot(dx,dz)<(behind?85:128)
      })
      this.populate(p,72)
    }
    for(const w of this.people){
      // The walk is driven by distance. Advance weight shifts separately
      // in simulation time so pausing and reference shots remain exact.
      if(w.blend<1)w.rest=(w.rest+dt/(5.7+(w.seed%24)*.112))%1
      if(w.waiting!==undefined){
        w.waiting-=dt
        if(w.waiting>0)continue
        w.waiting=undefined
      }
      const a=heading(w)-w.heading
      const angle=Math.atan2(Math.sin(a),Math.cos(a))
      const turn=Math.sign(angle)*Math.min(Math.abs(angle)*(1-Math.exp(-dt*8)),dt*3.4)
      w.heading+=turn
      if(w.pause>0){
        w.pause-=dt
        if(w.pause<=0)w.sign*=-1
      }else if(Math.cos(a)<=.76){
        // Pivot with short steps, without adding distance to the path.
        w.speed=0
        w.phase+=Math.abs(turn)*.24
        w.blend=Math.min(.45,w.blend+dt*3)
        continue
      }else{
        const speed=Math.min(w.cruise,w.speed+dt*2.1)
        const step=advance(this.world,w,speed*dt)
        const [x,z]=step?sample(step):[w.x,w.z]
        if(step&&!nearPlayer(p,x,z)&&this.clear(x,z,w)){
          const y=this.world.ground(x,z)
          if(Math.abs(y-w.y)<.19){
            Object.assign(w,step,{x,y,z,speed})
            w.metres+=speed*dt
            w.phase+=speed*dt/w.scale
            w.blend=Math.min(1,w.blend+dt*4)
            continue
          }
        }
        w.pause=1.2+(w.seed%32)*.08
      }
      w.speed=0
      w.blend=Math.max(0,w.blend-dt*4)
    }
  }
}

import {phase,period,type SignalNetwork,type Approach} from './signalPlan.ts'
import {key,random,size,type World} from './geography.ts'
import {lanesFor,type Lane} from './trafficLanes.ts'
import type {Player} from './motion.ts'

type Body={x:number;z:number;u:number;v:number}
type Start={lane:Lane;at:number;seed:number}
export type Motorist=Start&Body&{
  speed:number;cruise:number;paint:number;shape:number;metres:number
  braking:boolean;exit:Lane;committed?:Approach
}
type Observer=Pick<Player,'x'|'z'|'drive'|'yaw'>
type Blocked=(x:number,z:number,r:number)=>boolean
export const capacity=48
const dot=(a:Body,b:Body)=>a.u*b.u+a.v*b.v
const distance=(a:Observer|Body,b:Body)=>Math.hypot(a.x-b.x,a.z-b.z)
const anchors=[-1.24,0,1.24]

// Match the three discs used for the player's car, including its nose
// and tail. Foot traffic gets the smaller player radius.
function hits(c:Body,x:number,z:number,r:number){
  const dx=x-c.x,dz=z-c.z
  if(Math.abs(dx)>r+2.25||Math.abs(dz)>r+2.25)return false
  return anchors.some(d=>(dx-d*c.u)**2+(dz-d*c.v)**2<(r+.97)**2)
}
function exit(lane:Lane,seed:number){
  const preferred=lane.next[0],other=lane.next[1]
  // Branch occasionally at a genuine junction. A fixed choice per car
  // and approach keeps previewing a turn independent of render cadence.
  return other&&random(seed^lane.road.id^Math.round(lane.b[0]*31))()<.114?other:preferred
}
function lateral(l:Lane,seed:number){
  const count=l.road.lanes??Math.round(l.road.w/3.4)
  // Keep a lane preference for the whole trip. Only roads wide enough for
  // a separate through lane get parallel flows, never the home courtyards.
  let side=l.offset
  if(l.road.oneway&&count>=2&&l.road.w/count>=3.05){
    const idx=count===2?seed%2:Math.floor((count-1)/2)+(seed%5===0?-1:seed%5===1?1:0)
    side=l.road.w*((idx+.5)/count-.5)
  }else if(!l.road.oneway&&count===4&&l.road.w>=12.4&&seed%3===0)side=l.road.w*.375
  return side
}
function position(l:Lane,at:number,seed:number){
  const side=lateral(l,seed)
  return {x:l.a[0]+l.u*at-l.v*side,z:l.a[1]+l.v*at+l.u*side}
}
// The meeting point of the two shifted lane axes can be several metres
// before the OSM vertex. Steering to the vertex first cuts across oncoming
// lanes when turning right onto a four-lane avenue.
function corner(c:Motorist){
  const l=c.lane,k=c.exit,cos=l.u*k.u+l.v*k.v
  if(cos>.75)return {end:l.len,start:0}
  const cross=l.u*k.v-l.v*k.u,side=lateral(l,c.seed)
  const back=(cos*side-lateral(k,c.seed))/cross
  return {end:l.len+Math.max(-l.len*.72,back),start:Math.min(k.len*.72,back*cos+side*cross)}
}
function steering(c:Motorist,end:number,start:number){
  let l=c.lane,d=c.at+4.7
  if(d>end){
    d+=start-end;l=c.exit
    while(d>l.len){d-=l.len;l=exit(l,c.seed)}
  }
  const target=position(l,d,c.seed)
  const a=Math.atan2(target.z-c.z,target.x-c.x)
  const angle=Math.atan2(c.v,c.u)
  return Math.atan2(Math.sin(a-angle),Math.cos(a-angle))
}

// Look through short OSM edges. Otherwise a car only notices red on
// reaching the final segment and may already be past the braking point.
function signalGap(net:SignalNetwork,c:Motorist,brake:number){
  // Expire an amber decision once the line drops behind this car.
  // A later lap through the same junction must obey the new phase.
  const previous=c.committed
  c.committed=undefined
  let lane=c.lane,d=-c.at
  while(d<48){
    for(const stop of net.stops.get(lane)??[]){
      const gap=d+stop.at-2.3
      if(gap<-.001)continue
      const color=phase(net.time,stop.offset)
      if(color==='green')continue
      if(previous===stop||(color==='amber'&&c.speed*c.speed>2*brake*gap)){
        c.committed=stop
        continue
      }
      return gap
    }
    d+=lane.len
    lane=lane===c.lane?c.exit:exit(lane,c.seed)
  }
  return Infinity
}

export class Traffic {
  cars:Motorist[]=[]
  private bins=new Map<number,Start[]>()
  private clock=0
  private wave=0
  private world:World
  private blocked:Blocked
  constructor(world:World,blocked:Blocked=()=>false){
    this.world=world;this.blocked=blocked
    const rnd=random(7831)
    for(const lane of world.signals?.lanes??lanesFor(world.city.roads)){
      const spacing=lane.limit>=12?41:lane.limit>=11?58:lane.limit>9?93:164
      for(let at=rnd()*spacing;at<lane.len;at+=spacing){
        const {x,z}=position(lane,at,0)
        const k=key(Math.floor(x/size),Math.floor(z/size))
        if(!this.bins.has(k))this.bins.set(k,[])
        this.bins.get(k)!.push({lane,at,seed:Math.floor(rnd()*1e8)})
      }
    }
  }
  obstacle=(x:number,z:number,r:number)=>this.cars.some(c=>hits(c,x,z,r))
  reset(p:Observer){
    this.cars=[];this.clock=0;this.wave=0
    this.seed(p,true)
  }
  private clear(c:Body,p:Observer){
    if(hits(c,p.x,p.z,p.drive?.94:.34))return false
    if(p.drive)for(const d of [-1.17,1.17]){
      if(hits(c,p.x+Math.sin(p.yaw)*d,p.z-Math.cos(p.yaw)*d,.94))return false
    }
    for(const d of anchors){
      const x=c.x+c.u*d,z=c.z+c.v*d
      if(this.blocked(x,z,.92)||this.world.wall(x,z,.92)||this.world.wet(x,z))return false
    }
    return true
  }
  private seed(p:Observer,initial:boolean){
    const a=Math.floor(p.x/size),b=Math.floor(p.z/size)
    const candidates:Motorist[]=[]
    for(let i=a-3;i<=a+3;i++)for(let j=b-3;j<=b+3;j++){
      for(const s of this.bins.get(key(i,j))??[]){
        const {lane:l,at}=s,seed=s.seed+this.wave*100000000,pt=position(l,at,seed)
        const dx=p.x-pt.x,dz=p.z-pt.z,r=Math.hypot(dx,dz)
        if(r>275||r<(initial?12:202))continue
        if(!initial&&(dx*l.u+dz*l.v<r*.38||this.wave%Math.round((l.limit>=12?58:92)/l.limit)!==s.seed%Math.round((l.limit>=12?58:92)/l.limit)))continue
        const rnd=random(seed),cruise=.76+.24*rnd()
        candidates.push({...s,seed,...pt,u:l.u,v:l.v,cruise,speed:l.limit*cruise,exit:exit(l,seed),
          paint:rnd(),shape:rnd(),metres:0,braking:false})
      }
    }
    candidates.sort((a,b)=>distance(p,a)-distance(p,b))
    for(const c of candidates){
      if(this.cars.length>=capacity)break
      if(!this.clear(c,p)||this.cars.some(o=>o.seed===c.seed||distance(o,c)<11.5))continue
      if(this.world.signals){
        const gap=signalGap(this.world.signals,c,5.2)
        if(gap<2)continue
        c.speed=Math.min(c.speed,Math.sqrt(8*(gap-1.55)))
      }
      this.cars.push(c)
    }
  }
  frame(p:Observer,dt:number,wet=false){
    const lights=this.world.signals
    if(lights)lights.time=(lights.time+dt)%period
    this.clock+=dt
    if(this.clock>=1){
      this.clock%=1
      // Replenish from incoming streets beyond the close pedestrian views.
      // Retain outgoing vehicles well beyond that ring to avoid border flicker.
      this.cars=this.cars.filter(c=>distance(p,c)<338)
      this.wave++
      this.seed(p,false)
    }
    for(const c of this.cars){
      const {end,start}=corner(c)
      const turn=steering(c,end,start)
      const remaining=end-c.at
      const bend=1-(c.lane.u*c.exit.u+c.lane.v*c.exit.v)
      const limit=c.lane.limit*c.cruise*(wet?.79:1)
      let target=Math.min(limit,limit/(1+Math.abs(turn)*1.8))
      if(bend>.21)target=Math.min(target,Math.sqrt(15+5*Math.max(0,remaining-4)))
      const brake=wet?3.8:5.2
      const line=lights?signalGap(lights,c,brake):Infinity
      let gap=line,lead=0
      const yieldTo=(x:number,z:number,r:number,speed:number)=>{
        const dx=x-c.x,dz=z-c.z,along=dx*c.u+dz*c.v
        if(along<0||Math.abs(dx*c.v-dz*c.u)>=r)return
        const available=along-(r+1.38)
        if(available<gap){gap=available;lead=speed}
      }
      yieldTo(p.x,p.z,p.drive?2.02:1.55,0)
      if(p.drive)for(const d of [-1.17,1.17])yieldTo(p.x+Math.sin(p.yaw)*d,p.z-Math.cos(p.yaw)*d,2,0)
      for(const o of this.cars){
        const dx=o.x-c.x,dz=o.z-c.z
        if(o===c||Math.abs(dx)>42||Math.abs(dz)>42)continue
        const cosine=dot(c,o)
        if(cosine>.72){
          yieldTo(o.x-o.u*1.24,o.z-o.v*1.24,2.05,o.speed*cosine)
          continue
        }
        // Compare arrival at the crossing of two heading rays. Ties are
        // broken by the stable seed, so both drivers never claim priority.
        const cross=c.u*o.v-c.v*o.u
        if(Math.abs(cross)<.35)continue
        const a=(dx*o.v-dz*o.u)/cross,b=(dx*c.v-dz*c.u)/cross
        if(a<3||b< -3||a>35||b>35)continue
        const t=a/Math.max(3,c.speed),s=b/Math.max(3,o.speed)
        if(t-s<1.8&&(t-s>.23||Math.abs(t-s)<=.23&&c.seed>o.seed)&&a-4.8<gap){
          gap=a-4.8;lead=0
        }
      }
      // Safe speed from available stopping distance and leader speed.
      // Enforce a separate hard clearance for sudden pedestrian movement.
      if(Number.isFinite(gap)){
        target=Math.min(target,Math.max(0,Math.sqrt(lead**2+2*brake*Math.max(0,gap-1.55)+(brake*.68)**2)-brake*.68))
      }
      c.braking=c.speed>target+.35||target<.15
      c.speed+=Math.max(-dt*brake,Math.min(dt*2.34,target-c.speed))
      const d=Math.min(c.speed*dt,line)
      if(d<.0001)continue
      const angle=Math.atan2(c.v,c.u)+Math.sign(turn)*Math.min(Math.abs(turn)*d*.42,d*.31)
      const u=Math.cos(angle),v=Math.sin(angle),x=c.x+u*d,z=c.z+v*d
      const body={x,z,u,v}
      if(!this.clear(body,p)||this.cars.some(o=>o!==c&&Math.abs(o.x-x)<5&&Math.abs(o.z-z)<5&&
        anchors.some(a=>hits(o,x+u*a,z+v*a,.97)))){
        c.speed=0;c.braking=true;continue
      }
      c.x=x;c.z=z;c.u=u;c.v=v;c.metres+=d
      c.at=(x-c.lane.a[0])*c.lane.u+(z-c.lane.a[1])*c.lane.v
      // At a right turn the shifted paths meet before the OSM node.
      // Switch on the heading bisector as well to avoid circling the node.
      const onExit=u*c.exit.u+v*c.exit.v>u*c.lane.u+v*c.lane.v
      if(c.at>=end-.05||onExit&&c.at>end-3.6){
        c.lane=c.exit;c.exit=exit(c.lane,c.seed)
        c.at=(x-c.lane.a[0])*c.lane.u+(z-c.lane.a[1])*c.lane.v
      }
    }
  }
}

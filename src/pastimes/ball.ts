import {clamp} from '../geography.ts'
import type {Player} from '../motion.ts'
import type {Pose} from '../cityWire.ts'
import {onCourt,ring,toCourt,type Court} from './courts.ts'
import {facing,solid,type Hitting} from './solid.ts'

// One ball lies on every pitch. Whoever touches it last rolls it for everyone:
// their pose carries where it is, as a free chair number after the snowballs
// (2500 to 2599) and the two counters. The others only follow.
const first=2600,kinds=23,levels=64,lift=.15,span=50
export type Touch='bounce'|'wall'|'post'|'net'|'rim'|'goal'|'basket'
export const radius={foot:.11,basket:.12}
const spring={foot:.6,basket:.74}
type Origin={x:number;y:number;z:number}

const segment=(p:number[],a:number[],b:number[])=>{
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=d[0]**2+d[1]**2+d[2]**2
  const t=clamp(((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1]+(p[2]-a[2])*d[2])/l,0,1)
  return [a[0]+d[0]*t,a[1]+d[1]*t,a[2]+d[2]*t]
}

export class Ball{
  readonly court:Court
  x=0;y=0;z=0;vx=0;vy=0;vz=0
  /** Rolling, read by the picture. */
  turn=0
  resting=true
  /** `me`, another player's name, or nobody yet. */
  owner?:string
  readonly id:number
  /** When I took it over. */
  since=0
  private heard=0
  private aim?:Origin
  private still=0
  private left=0
  constructor(court:Court,w:Hitting['world']){
    this.court=court
    let id=0
    for(const c of court.id)id=(id*31+c.charCodeAt(0))%9973
    this.id=id%kinds
    this.home(w)
  }
  get r(){return radius[this.court.kind]}
  home(w:Hitting['world']){
    // By the hoop on a basketball court, on the centre spot of a pitch.
    const hoop=this.court.hoops[0],[x,z]=onCourt(this.court,hoop?hoop.u-hoop.dir*3.2:0,0)
    this.x=x;this.z=z;this.y=w.ground(x,z)+this.r
    this.vx=this.vy=this.vz=0;this.resting=true;this.owner=undefined;this.aim=undefined;this.left=0
  }
  push(vx:number,vy:number,vz:number,now:number){
    this.vx=vx;this.vy=vy;this.vz=vz
    this.resting=false;this.still=0;this.aim=undefined
    if(this.owner!=='me')this.since=now
    this.owner='me'
  }
  /** Walking into it rolls it on in front of the feet. */
  dribble(p:Origin,vx:number,vz:number,now:number){
    const dx=this.x-p.x,dz=this.z-p.z,d=Math.hypot(dx,dz)||.01,reach=.36+this.r
    if(d>reach||this.y>p.y+.8||this.y<p.y-.5)return false
    const into=(vx*dx+vz*dz)/d
    if(into<.25||(this.vx*dx+this.vz*dz)/d>into*1.15)return false
    const pace=Math.hypot(vx,vz)*1.32+.5
    this.push((dx/d*.45+vx/(Math.hypot(vx,vz)||1)*.55)*pace,Math.max(this.vy,.25*into*.4),(dz/d*.45+vz/(Math.hypot(vx,vz)||1)*.55)*pace,now)
    return true
  }
  near(p:Origin){return Math.hypot(this.x-p.x,this.z-p.z)<1.65&&Math.abs(this.y-this.r-p.y)<1.4}
  kick(p:Player,power:number,now:number){
    const yaw=p.yaw+p.view,speed=7+18*power,rise=clamp(p.pitch+.2,.03,.95)
    this.push(Math.sin(yaw)*speed*Math.cos(rise),speed*Math.sin(rise),-Math.cos(yaw)*speed*Math.cos(rise),now)
  }
  /** From above the head. A fair throw at a hoop is helped a little on its way. */
  shoot(p:Player,power:number,now:number){
    let yaw=p.yaw+p.view,speed=5+6*power
    let rise=clamp(p.pitch+.58,.35,1.25)
    const x=p.x+.25*Math.sin(yaw),z=p.z-.25*Math.cos(yaw),y=p.y+2.05
    for(const h of this.court.hoops){
      const [a,b]=onCourt(this.court,h.u,h.v),[px,pz]=onCourt(this.court,h.pole,0),d=Math.hypot(a-x,b-z)
      const up=p.world.ground(px,pz)+ring.height-y,turn=Math.atan2(a-x,z-b)-yaw
      const off=Math.atan2(Math.sin(turn),Math.cos(turn))
      if(d>13||Math.abs(off)>.2)continue
      // Close to the pole a flat throw cannot come down through the ring.
      rise=clamp(Math.max(rise,Math.atan2(up,d)+.5),.35,1.3)
      const clean=Math.sqrt(4.905*d*d/(d*Math.tan(rise)-up))/Math.cos(rise)
      // The air holds the ball back a little on the way.
      const flight=d/(clean*Math.cos(rise)),wanted=clean*(1+.05*flight)
      yaw+=off*.75
      if(Math.abs(speed/wanted-1)<.13)speed=wanted*(1+(speed/wanted-1)*.12)
      break
    }
    this.x=x;this.y=y;this.z=z
    this.push(Math.sin(yaw)*speed*Math.cos(rise),speed*Math.sin(rise),-Math.cos(yaw)*speed*Math.cos(rise),now)
  }
  step(p:Hitting,dt:number,now:number,feel:(what:Touch,power:number)=>void,body:(x:number,y:number,z:number)=>boolean=()=>false){
    if(this.owner!=='me'&&this.owner!==undefined){
      // Theirs. Without news for a while it lies where it was last seen.
      if(now-this.heard>9000){this.owner=undefined;this.aim=undefined;this.vx=this.vy=this.vz=0;this.resting=false}
      else if(this.aim){
        const k=1-Math.exp(-dt*11),dx=(this.aim.x-this.x)*k,dz=(this.aim.z-this.z)*k
        this.x+=dx;this.z+=dz;this.y+=(this.aim.y-this.y)*k
        this.turn+=Math.hypot(dx,dz)/this.r
        if(dt>0){this.vx=dx/dt;this.vz=dz/dt}
        return
      }
    }
    if(this.resting)return
    const w=p.world,{r}=this,bounce=spring[this.court.kind]
    while(dt>1e-9&&!this.resting){
      const t=Math.min(dt,1/120)
      dt-=t
      this.vy-=9.81*t
      const drag=Math.exp(-.12*t)
      this.vx*=drag;this.vz*=drag
      const x=this.x+this.vx*t,z=this.z+this.vz*t,y=this.y+this.vy*t
      const speed=Math.hypot(this.vx,this.vz)
      if(speed>.02&&(solid(p,x,y,z,r)||body(x,y,z))){
        const [u,v]=facing(p,x,y,z,this.vx,this.vz),into=this.vx*u+this.vz*v
        if(into<0){
          this.vx-=1.55*into*u;this.vz-=1.55*into*v
          if(-into>1)feel('wall',-into/12)
        }else{this.vx*=.5;this.vz*=.5}
        // It keeps its place this step, only the way changes.
        this.y=y
      }else{this.x=x;this.z=z;this.y=y;this.turn+=speed*t/r}
      this.fittings(w,feel)
      const floor=w.ground(this.x,this.z,this.y)+r
      if(this.y<floor){
        this.y=floor
        if(this.vy<-1.1){
          feel('bounce',-this.vy/9)
          this.vy*=-bounce;this.vx*=.93;this.vz*=.93
        }else{
          this.vy=0
          const v=Math.hypot(this.vx,this.vz),slow=Math.max(0,v-1.15*t)
          if(v){this.vx*=slow/v;this.vz*=slow/v}
          this.still=slow<.06?this.still+t:0
          if(this.still>.35){this.resting=true;this.vx=this.vz=0}
        }
      }
      const [hx,hz]=this.court.p
      // Over the fence, into the river or carried away: a new one after a moment.
      if(w.wet(this.x,this.z,this.y)||Math.hypot(this.x-hx,this.z-hz)>75)this.left+=t
      else this.left=0
      if(this.left>1.5){this.home(w);return}
    }
  }
  private hit(c:number[],size:number,q:number[],feel:(what:Touch,power:number)=>void,what:Touch,give:number){
    const d=[q[0]-c[0],q[1]-c[1],q[2]-c[2]],n=Math.hypot(...d),gap=this.r+size
    if(n>=gap||n<1e-4)return
    const [u,h,v]=d.map(k=>k/n),s=Math.sin(this.court.angle),k=Math.cos(this.court.angle)
    const nx=u*k-v*s,nz=u*s+v*k,into=this.vx*nx+this.vy*h+this.vz*nz
    this.x+=nx*(gap-n);this.z+=nz*(gap-n);this.y+=h*(gap-n)
    if(into>=0)return
    this.vx-=(1+give)*into*nx;this.vy-=(1+give)*into*h;this.vz-=(1+give)*into*nz
    if(-into>.6)feel(what,-into/9)
  }
  /** Posts, nets, boards and rings, in the numbers of the drawn court. */
  private fittings(w:Hitting['world'],feel:(what:Touch,power:number)=>void){
    const {court,r}=this,[u,v]=toCourt(court,this.x,this.z)
    for(const g of court.goals){
      if(Math.abs(u-g.u)>g.depth+1||Math.abs(v)>g.half+1)continue
      const [gx,gz]=onCourt(court,g.u,0),y=this.y-w.ground(gx,gz),q=[u,y,v]
      for(const side of [-g.half,g.half])this.hit(segment(q,[g.u,0,side],[g.u,g.height,side]),.06,q,feel,'post',.55)
      this.hit(segment(q,[g.u,g.height,-g.half],[g.u,g.height,g.half]),.06,q,feel,'post',.55)
      const inside=(u-g.u)*g.dir,back=g.depth*(1-.5*clamp(y/g.height,0,1))
      if(inside>r&&inside<back+.4&&Math.abs(v)<g.half&&y<g.height){
        if(!this.scored){this.scored=true;feel('goal',1)}
        // The net takes the pace out of it.
        if(inside>back-r||Math.abs(v)>g.half-r*1.4){this.vx*=.82;this.vz*=.82;if(inside>back-r)this.stop(g.dir)}
      }
    }
    for(const h of court.hoops){
      if(Math.abs(u-h.u)>1.6||Math.abs(v-h.v)>1.6)continue
      const [px,pz]=onCourt(court,h.pole,0),y=this.y-w.ground(px,pz),q=[u,y,v]
      this.hit([h.board,clamp(y,2.98,3.66),clamp(v,h.v-.555,h.v+.555)],.03,q,feel,'wall',.5)
      this.hit(segment(q,[h.pole,0,0],[h.pole,3.48,0]),.05,q,feel,'post',.5)
      const du=u-h.u,dv=v-h.v,d=Math.hypot(du,dv)||.001
      this.hit([h.u+du/d*ring.radius,ring.height,h.v+dv/d*ring.radius],.011,q,feel,'rim',.42)
      if(d<ring.radius&&this.vy<0&&y<ring.height&&y>ring.height-.3&&!this.scored){
        this.scored=true;feel('basket',1)
        this.vx*=.35;this.vz*=.35;this.vy*=.6
      }
    }
    if(this.scored&&court.goals.every(g=>(u-g.u)*g.dir<-.5)&&court.hoops.every(()=>this.y-this.r<w.ground(this.x,this.z)+.4))this.scored=false
  }
  private scored=false
  /** Lose the speed towards the back of the net. */
  private stop(dir:number){
    const s=Math.sin(this.court.angle),k=Math.cos(this.court.angle),into=(this.vx*k+this.vz*s)*dir
    if(into>0){this.vx-=1.1*into*dir*k;this.vz-=1.1*into*dir*s}
  }
  fields(p:Origin,floor:number){
    if(this.owner!=='me')return
    const dx=this.x-p.x,dz=this.z-p.z
    if(Math.max(Math.abs(dx),Math.abs(dz))>=span)return
    const h=clamp(Math.round((this.y-this.r-floor)/lift),0,levels-1)
    return {seat:first+h*kinds+this.id,sip:Math.round((dx/span+1)*499.5),cheer:Math.round((dz/span+1)*499.5)}
  }
  /** True when the message was about this ball. */
  receive(name:string,p:Pose,ground:(x:number,z:number,y:number)=>number,now:number){
    const x=p.x+(p.sip!/499.5-1)*span,z=p.z+(p.cheer!/499.5-1)*span
    if(this.owner==='me'){
      // A newcomer takes the ball. Its last keeper needs a moment to notice me.
      const theirs=this.rival===name&&now-this.heard<900
      this.heard=now;this.rival=name
      if(theirs&&(now-this.since<1500||Math.random()>.2))return
      if(!theirs&&now-this.since<800)return
    }
    this.owner=this.rival=name;this.heard=now;this.resting=false
    this.aim={x,z,y:ground(x,z,p.y+1)+this.r+Math.floor((p.seat!-first)/kinds)*lift}
  }
  private rival?:string
}
export const ballSeat=(p:Pose)=>p.model===-1&&p.seat!==undefined&&p.seat>=first&&p.seat<first+kinds*levels&&p.sip!==undefined&&p.cheer!==undefined?
  (p.seat-first)%kinds:undefined

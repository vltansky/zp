import {clamp} from '../geography.ts'
import type {Player} from '../motion.ts'
import type {Pose} from '../cityWire.ts'
import {onCourt,ring,toCourt,type Court} from './courts.ts'
import {facing,solid,type Hitting} from './solid.ts'

// One ball lies on every pitch. Whoever touches it last rolls it for everyone:
// their pose carries where it is, as a free chair number after the snowballs
// (2500 to 2599) and the two counters. The others only follow.
const first=2600,kinds=23,levels=64,lift=.15,span=50
// 2049–2056 are passengers, 2200 starts carousels. Older players ignore
// 2100–2122 and see a pedestrian. The 3072+ range can look like a vehicle.
const goalSeat=2100,restartMs=5000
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
  /** One score per end of the pitch, in court.goals order. */
  readonly score=[0,0]
  private restartAt=0
  private end=0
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
    this.restartAt=0;this.scored=false;this.still=0
    this.vx=this.vy=this.vz=0;this.resting=true;this.owner=undefined;this.aim=undefined;this.left=0
  }
  push(vx:number,vy:number,vz:number,now:number){
    if(this.restartAt)return
    this.vx=vx;this.vy=vy;this.vz=vz
    this.resting=false;this.still=0;this.aim=undefined
    if(this.owner!=='me')this.since=now
    this.owner='me'
  }
  /** Walking into it rolls it on in front of the feet. */
  dribble(p:Origin,vx:number,vz:number,now:number){
    const dx=this.x-p.x,dz=this.z-p.z,d=Math.hypot(dx,dz)||.01,reach=.36+this.r
    if(this.restartAt||d>reach||this.y>p.y+.8||this.y<p.y-.5)return false
    const into=(vx*dx+vz*dz)/d
    if(into<.25||(this.vx*dx+this.vz*dz)/d>into*1.15)return false
    const pace=Math.hypot(vx,vz)*1.32+.5
    this.push((dx/d*.45+vx/(Math.hypot(vx,vz)||1)*.55)*pace,Math.max(this.vy,.25*into*.4),(dz/d*.45+vz/(Math.hypot(vx,vz)||1)*.55)*pace,now)
    return true
  }
  near(p:Origin){return !this.restartAt&&Math.hypot(this.x-p.x,this.z-p.z)<1.65&&Math.abs(this.y-this.r-p.y)<1.4}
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
    if(this.restartAt){
      if(now<this.restartAt)return
      // Keep sending the centred position until the next touch, including
      // to players who only understand ordinary ball positions.
      const owner=this.owner
      this.home(p.world)
      this.owner=owner
      return
    }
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
      const lastX=this.x,lastZ=this.z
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
      this.fittings(w,feel,lastX,lastZ,now)
      if(this.restartAt)return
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
  private fittings(w:Hitting['world'],feel:(what:Touch,power:number)=>void,lastX:number,lastZ:number,now:number){
    const {court,r}=this,[u,v]=toCourt(court,this.x,this.z)
    for(const g of court.goals){
      if(Math.abs(u-g.u)>g.depth+1||Math.abs(v)>g.half+1)continue
      const [gx,gz]=onCourt(court,g.u,0),y=this.y-w.ground(gx,gz),q=[u,y,v]
      for(const side of [-g.half,g.half])this.hit(segment(q,[g.u,0,side],[g.u,g.height,side]),.06,q,feel,'post',.55)
      this.hit(segment(q,[g.u,g.height,-g.half],[g.u,g.height,g.half]),.06,q,feel,'post',.55)
      const inside=(u-g.u)*g.dir,back=g.depth*(1-.5*clamp(y/g.height,0,1))
      if(inside>r&&inside<back+.4&&Math.abs(v)<g.half&&y<g.height){
        // The whole ball must cross from the field, between the posts
        // and under the bar. A ball entering through the net cannot score.
        if(this.owner==='me'&&(toCourt(court,lastX,lastZ)[0]-g.u)*g.dir<=r&&Math.abs(v)+r<g.half&&y+r<g.height){
          const end=court.goals.indexOf(g)
          if(this.score[end]===99)this.score.fill(0)
          this.score[end]++
          this.pause(end,now+restartMs)
          feel('goal',1)
          return
        }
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
    if(this.scored&&this.y-this.r<w.ground(this.x,this.z)+.4)this.scored=false
  }
  private scored=false
  /** Lose the speed towards the back of the net. */
  private stop(dir:number){
    const s=Math.sin(this.court.angle),k=Math.cos(this.court.angle),into=(this.vx*k+this.vz*s)*dir
    if(into>0){this.vx-=1.1*into*dir*k;this.vz-=1.1*into*dir*s}
  }
  secondsLeft(now:number){return Math.max(0,Math.ceil((this.restartAt-now)/1000))}
  private pause(end:number,until:number){
    this.restartAt=until;this.end=end
    this.resting=true;this.aim=undefined;this.vx=this.vy=this.vz=0
  }
  fields(p:Origin,floor:number,now:number){
    if(this.owner!=='me')return
    if(this.restartAt){
      // The last digits carry half-seconds elapsed and the end that scored.
      // Repeat only during the pause, even when the kicker is >50 m away.
      if(now>=this.restartAt)return
      const phase=clamp(Math.floor((now+restartMs-this.restartAt)/500),0,9)
      return {seat:goalSeat+this.id,sip:this.score[0]*10+phase,cheer:this.score[1]*10+this.end}
    }
    const dx=this.x-p.x,dz=this.z-p.z
    if(Math.max(Math.abs(dx),Math.abs(dz))>=span)return
    const h=clamp(Math.round((this.y-this.r-floor)/lift),0,levels-1)
    return {seat:first+h*kinds+this.id,sip:Math.round((dx/span+1)*499.5),cheer:Math.round((dz/span+1)*499.5)}
  }
  /** True only for a new goal announcement, never a repeated pose. */
  receive(name:string,p:Pose,ground:(x:number,z:number,y:number)=>number,now:number){
    if(this.restartAt||ballSeat(p)!==this.id)return
    if(p.seat===goalSeat+this.id){
      const end=p.cheer!%10,g=this.court.goals[end]
      if(!g||Math.hypot(p.x-this.court.p[0],p.z-this.court.p[1])>=90)return
      const [x,z]=onCourt(this.court,g.u+g.dir*.35,0)
      // A tap on the line may score before the first position was sent.
      const following=this.owner===name&&now-this.heard<9000&&this.aim&&Math.hypot(this.aim.x-x,this.aim.z-z)<15
      if(!following&&Math.hypot(p.x-x,p.z-z)>3)return
      const next=[Math.floor(p.sip!/10),Math.floor(p.cheer!/10)]
      // Ignore duplicates and stale poses. A new arrival can catch up with
      // the current keeper's tally, never add the same goal on every frame.
      if(next[end]<1||next[0]>99||next[1]>99)return
      if(this.score[end]===99){
        if(next[end]!==1||next[1-end]!==0)return
      }else if(next[end]<=this.score[end]||next[1-end]<this.score[1-end])return
      this.score[0]=next[0];this.score[1]=next[1]
      this.x=x;this.z=z;this.y=ground(x,z,p.y+1)+this.r
      this.owner=this.rival=name;this.heard=now
      this.pause(end,now+restartMs-p.sip!%10*500)
      return true
    }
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
export function ballSeat(p:Pose){
  if(p.model!==-1||p.seat===undefined||p.sip===undefined||p.cheer===undefined)return
  if(p.seat>=goalSeat&&p.seat<goalSeat+kinds)return p.seat-goalSeat
  if(p.seat>=first&&p.seat<first+kinds*levels)return (p.seat-first)%kinds
}

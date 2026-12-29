import {dice,footing,houseAt,roofsAround,type Loft,type Perch} from './birdPlan.ts'
import type {Species} from './birdModel.ts'
import type {World} from './geography.ts'

// One bird as the renderer needs it. `open` runs from closed wings to spread
// ones, `flap` and `hand` are wing angles, `peck` lowers the head and `step`
// is the walking phase.
export type Bird={species:Species;x:number;y:number;z:number;yaw:number;pitch:number;bank:number
  open:number;flap:number;hand:number;peck:number;step:number;size:number;tone:number;seed:number}
type Walker=Bird&{mode:'ground'|'air';wait:number;tx:number;tz:number;hungry:boolean;startle:number;beat:number
  vx:number;vy:number;vz:number;along:number;across:number;up:number;ax:number;az:number;gone:boolean}
export type Threat={x:number;z:number;reach:number}

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const ease=(value:number,goal:number,rate:number,dt:number)=>value+(goal-value)*(1-Math.exp(-rate*dt))
const traits={
  pigeon:{walk:.42,cruise:11.5,climb:4.4,beat:7.2,glide:.12,near:2.1,spread:2.3},
  crow:{walk:.5,cruise:8.5,climb:3,beat:3.9,glide:.2,near:4.2,spread:3.4}
}

// How close somebody may come before the birds leave. A person standing still
// can have pigeons at their feet; a runner sends them up from metres away.
export const personReach=(speed:number)=>.9+1.15*Math.min(6,Math.abs(speed))
export const carReach=(speed:number)=>2.4+.55*Math.min(16,Math.abs(speed))

// City birds tolerate passing traffic. Only anticipate a car along its
// heading, and start the alarm at the end of its short approach.
export function trafficThreat(c:{x:number;z:number;u:number;v:number;speed:number},x:number,z:number):Threat|undefined{
  const dx=x-c.x,dz=z-c.z
  if(Math.abs(dx)+Math.abs(dz)>26)return
  const ahead=Math.max(0,Math.min(dx*c.u+dz*c.v-1,c.speed*.7,12))
  if(Math.abs(dx-c.u*ahead)+Math.abs(dz-c.v*ahead)>9)return
  return {x:c.x+c.u*ahead,z:c.z+c.v*ahead,reach:2.3}
}

// A flock that feeds on the ground, flies a turn over the roofs when somebody
// comes too close, and settles again once the place is quiet.
export class Flock{
  readonly birds:Walker[]
  readonly perch:Perch
  mode:'ground'|'air'|'landing'='ground'
  private readonly world:World
  private readonly clear:(x:number,z:number,r:number)=>boolean
  private readonly random:()=>number
  private readonly floor:number
  // The point the flying flock gathers around.
  private x=0;private y=0;private z=0;private yaw=0
  private exit=0;private ceiling?:number;private turn=1;private ring=22;private stay=0;private clock=0
  constructor(world:World,perch:Perch,clear:(x:number,z:number,r:number)=>boolean,share=1){
    this.world=world;this.perch=perch;this.clear=clear
    const random=this.random=dice(perch.seed)
    this.floor=world.height(perch.x,perch.z)
    const count=Math.max(1,Math.round(perch.count*share))
    this.birds=[]
    for(let i=0;i<count;i++){
      const [x,z]=this.place()
      this.birds.push({species:perch.species,x,z,y:world.ground(x,z),yaw:random()*6.28,pitch:0,bank:0,open:0,flap:0,hand:0,peck:0,step:0,
        size:.94+random()*.12,tone:random(),seed:random(),mode:'ground',wait:random()*3,tx:x,tz:z,hungry:random()<.7,startle:-1,beat:random()*6.28,
        vx:0,vy:0,vz:0,ax:x,az:z,along:(random()-.5)*2*traits[perch.species].spread,across:(random()-.5)*2*traits[perch.species].spread,up:(random()-.5)*1.8,gone:false})
    }
  }
  // Free ground in the flock's patch, away from its other birds.
  private place():[number,number]{
    const {x,z,count}=this.perch,reach=this.perch.species==='crow'?4:1.1+count*.13
    for(let n=0;n<9;n++){
      const a=this.random()*2*Math.PI,d=reach*Math.sqrt(this.random()),u=x+Math.sin(a)*d,v=z-Math.cos(a)*d
      if(this.birds.some(b=>Math.hypot(b.ax-u,b.az-v)<.3)||!footing(this.world,u,v,.15)||!this.clear(u,v,.15))continue
      return [u,v]
    }
    return [x+(this.random()-.5)*.6,z+(this.random()-.5)*.6]
  }
  get airborne(){return this.mode!=='ground'}
  // Send everyone up. The nearest bird goes first and the alarm runs through.
  startle(from:{x:number;z:number}){
    if(this.mode==='air')return false
    const {perch,world}=this,away=Math.atan2(perch.x-from.x,from.z-perch.z)
    let best=-Infinity
    for(let k=-4;k<=4;k++){
      const yaw=away+k*.34;let run=0
      while(run<30&&!houseAt(world,perch.x+Math.sin(yaw)*(run+3),perch.z-Math.cos(yaw)*(run+3),this.floor+1.5+run*.45,1.6))run+=3
      const score=run-Math.abs(k)*1.6
      if(score>best){best=score;this.exit=yaw}
    }
    this.ceiling??=Math.min(this.floor+34,roofsAround(world,perch.x,perch.z,46)+4)
    const landing=this.mode==='landing'
    this.mode='air';this.clock=0;this.stay=11+this.random()*11
    if(!landing){this.x=perch.x;this.z=perch.z;this.y=this.floor+.6;this.yaw=this.exit;this.ring=19+this.random()*9}
    this.turn=this.random()<.5?-1:1
    for(const b of this.birds)if(b.mode==='ground')b.startle=Math.hypot(b.x-from.x,b.z-from.z)*.055+this.random()*.24
    return true
  }
  frame(dt:number,seconds:number,threats:readonly Threat[]){
    const {perch}=this
    if(this.mode!=='air')for(const t of threats)if(this.birds.some(b=>b.mode==='ground'&&Math.hypot(b.x-t.x,b.z-t.z)<t.reach)||
      this.mode==='landing'&&Math.hypot(perch.x-t.x,perch.z-t.z)<t.reach+4){this.startle(t);break}
    if(this.mode!=='ground')this.lead(dt,threats)
    for(const b of this.birds)if(b.mode==='ground')this.walk(b,dt,seconds);else this.fly(b,dt,seconds)
    if(this.mode==='landing'&&this.birds.every(b=>b.mode==='ground'))this.mode='ground'
  }
  private lead(dt:number,threats:readonly Threat[]){
    const {perch,world}=this,{cruise,climb}=traits[perch.species],top=this.ceiling!
    this.clock+=dt
    if(this.mode==='landing')return
    const dx=perch.x-this.x,dz=perch.z-this.z,d=Math.hypot(dx,dz)||1
    let want=this.exit
    // Round the square: along the ring, and in or out by how far off it is.
    if(this.clock>2.4){
      const off=Math.max(-1,Math.min(1,(d-this.ring)/this.ring))
      want=Math.atan2(dx,-dz)-this.turn*Math.PI/2*(1-off)
    }
    const speed=cruise*Math.min(1,.45+this.clock*.4)
    const ahead=houseAt(world,this.x+Math.sin(this.yaw)*7,this.z-Math.cos(this.yaw)*7,this.y,2.5)
    this.yaw+=Math.max(-1.3,Math.min(1.3,wrap(want-this.yaw)*2))*dt
    const run=ahead?speed*.35:speed
    this.x+=Math.sin(this.yaw)*run*dt;this.z-=Math.cos(this.yaw)*run*dt
    this.y+=Math.max(-3,Math.min(ahead?climb*1.7:climb,(top-this.y)*1.2))*dt
    if(this.clock<this.stay||threats.some(t=>Math.hypot(perch.x-t.x,perch.z-t.z)<t.reach+7))return
    // Come in along the open side the flock left by.
    if(Math.abs(wrap(Math.atan2(this.x-perch.x,perch.z-this.z)-this.exit))>.5||d<this.ring*.6)return
    this.mode='landing'
    for(const b of this.birds)b.ax=b.az=Infinity
    for(const b of this.birds)[b.ax,b.az]=this.place()
  }
  private walk(b:Walker,dt:number,seconds:number){
    if(b.startle>=0&&(b.startle-=dt)<0){
      const {climb}=traits[this.perch.species],yaw=this.exit+(this.random()-.5)*1.1
      b.mode='air';b.startle=-1;b.vx=Math.sin(yaw)*2.4;b.vz=-Math.cos(yaw)*2.4;b.vy=climb*.8
      return
    }
    b.open=ease(b.open,0,9,dt);b.pitch=ease(b.pitch,0,8,dt);b.bank=ease(b.bank,0,8,dt)
    b.flap=ease(b.flap,.2,9,dt);b.hand=ease(b.hand,0,9,dt)
    const dx=b.tx-b.x,dz=b.tz-b.z,d=Math.hypot(dx,dz)
    if(b.startle>=0){b.peck=ease(b.peck,0,16,dt);return}
    if(d>.04){
      const move=Math.min(d,traits[this.perch.species].walk*(.8+b.seed*.5)*dt)
      b.yaw+=wrap(Math.atan2(dx,-dz)-b.yaw)*Math.min(1,dt*9)
      b.x+=dx/d*move;b.z+=dz/d*move;b.y=this.world.ground(b.x,b.z,b.y)
      b.step+=move*52/Math.sqrt(b.size);b.peck=ease(b.peck,0,12,dt)
    }else if((b.wait-=dt)<0){
      b.wait=.8+this.random()*(this.perch.species==='crow'?6:3.4);b.hungry=this.random()<.72
      if(this.random()<.7){const [x,z]=this.place();this.stroll(b,x,z)}
    }else{
      // Two or three pecks, then a look around.
      const beat=Math.max(0,Math.sin(seconds*(5.4+b.seed*2)+b.seed*40))*Math.max(0,Math.sign(Math.sin(seconds*(1.1+b.seed)+b.seed*17)+.35))
      b.peck=ease(b.peck,b.hungry?Math.min(1,beat*1.5):0,18,dt)
      if(!b.hungry)b.yaw+=Math.sin(seconds*1.7+b.seed*30)*dt*.7
    }
  }
  private stroll(b:Walker,x:number,z:number){
    // A few steps, not a march across the patch.
    const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz)||1,k=Math.min(1,1.3/d),u=b.x+dx*k,v=b.z+dz*k
    if(!this.clear(u,v,.12)||!footing(this.world,u,v,.12))return
    b.tx=b.ax=u;b.tz=b.az=v
  }
  private fly(b:Walker,dt:number,seconds:number){
    const trait=traits[this.perch.species],landing=this.mode==='landing'
    let tx:number,ty:number,tz:number,speed=trait.cruise*1.15
    const ground=landing?this.world.ground(b.ax,b.az):0
    let near=Infinity
    if(landing){
      const d=near=Math.hypot(b.ax-b.x,b.az-b.z)
      // A long slope that flattens over the last metre.
      tx=b.ax;tz=b.az;ty=ground+Math.min(this.ceiling!-ground,Math.max(0,d-.6)*.62)
      // Still too high: brake and let the height go first.
      speed=Math.min(trait.cruise,1.1+d*.75)*Math.max(.3,1-Math.max(0,b.y-ty-1)/9)
      if(d<.22&&b.y-ground<.12){
        b.mode='ground';b.x=b.tx=b.ax;b.z=b.tz=b.az;b.y=ground;b.wait=.4+this.random();b.vx=b.vy=b.vz=0
        return
      }
    }else{
      const s=Math.sin(this.yaw),c=Math.cos(this.yaw),drift=Math.sin(seconds*(.5+b.seed*.4)+b.seed*20)
      const along=b.along+drift*1.2,across=b.across+Math.cos(seconds*.6+b.seed*31)
      tx=this.x+s*along+c*across;tz=this.z-c*along+s*across;ty=this.y+b.up+drift*.4
    }
    const dx=tx-b.x,dy=ty-b.y,dz=tz-b.z,d=Math.hypot(dx,dz)||1
    // Follow the leading point with its own speed, so nobody orbits the target.
    const lead=landing?0:trait.cruise*.8
    const wx=landing?dx/d*speed:Math.sin(this.yaw)*lead+dx*1.1,wz=landing?dz/d*speed:-Math.cos(this.yaw)*lead+dz*1.1
    const w=Math.hypot(wx,wz)||1,k=Math.min(1,speed/w),grip=landing?3.4:2.2
    b.vx=ease(b.vx,wx*k,grip,dt);b.vz=ease(b.vz,wz*k,grip,dt)
    b.vy=ease(b.vy,Math.max(-5,Math.min(trait.climb*1.25,dy*(landing?2.4:1.4))),4,dt)
    // A wall ahead: climb along it instead of flying through.
    if(houseAt(this.world,b.x+b.vx*dt,b.z+b.vz*dt,b.y+1.3,0)){b.vx=b.vz=0;b.vy=Math.max(b.vy,trait.climb)}
    b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt
    if(landing)b.y=Math.max(b.y,ground,this.world.height(b.x,b.z))
    // Rising ground: stay above it on the way out.
    else b.y=Math.max(b.y,this.world.height(b.x,b.z)+.05)
    const pace=Math.hypot(b.vx,b.vz),yaw=pace>.4?Math.atan2(b.vx,-b.vz):b.yaw,swing=wrap(yaw-b.yaw)
    b.yaw+=swing*Math.min(1,dt*7)
    const slow=Math.max(0,1-pace/7),effort=Math.max(slow,b.vy>.8?1:0,landing&&near<9?1:0)
    b.bank=ease(b.bank,Math.max(-.9,Math.min(.9,swing*5)),5,dt)
    b.pitch=ease(b.pitch,Math.min(1,slow*1.05)+b.vy*.035,7,dt)
    b.open=ease(b.open,1,14,dt);b.peck=ease(b.peck,0,14,dt)
    beatWings(b,trait.beat*(1+effort*.28),trait.glide,effort,dt,seconds)
  }
}

// Full strokes on the way up, shallow ones level, and spells on held wings.
function beatWings(b:Bird&{beat:number},rate:number,glide:number,effort:number,dt:number,seconds:number){
  b.beat+=rate*2*Math.PI*dt*(.94+b.seed*.12)
  const held=effort>.3?0:Math.max(0,Math.min(1,(glide-.5-.5*Math.sin(seconds*(.7+b.seed*.3)+b.seed*50))*6+.5))
  const size=(.62+effort*.42)*(1-held)
  b.flap=.16*(1-effort)+Math.sin(b.beat)*size+held*.12
  // The hand follows the arm and folds a little on the way up.
  b.hand=Math.sin(b.beat-1.15)*size*.75-held*.08
}

type Glider=Bird&{beat:number}
const soar={
  gull:{speed:7.6,beat:2.7,glide:.72},
  swift:{speed:13.5,beat:8.5,glide:.55},
  pigeon:{speed:12.5,beat:6.8,glide:.14}
}
// Birds that stay in the air. Their paths are functions of time, so they cost
// a few sines each and never collide with anything: the circle was checked.
export class Soarers{
  readonly birds:Glider[]
  readonly loft:Loft
  private clock:number
  constructor(loft:Loft,share=1){
    this.loft=loft
    const random=dice(loft.seed)
    this.clock=random()*500
    this.birds=Array.from({length:Math.max(2,Math.round(loft.count*share))},():Glider=>({species:loft.species,x:0,y:0,z:0,yaw:0,pitch:0,bank:0,
      open:1,flap:0,hand:0,peck:0,step:0,size:.94+random()*.12,tone:random(),seed:random(),beat:random()*6.28}))
    this.frame(0)
  }
  private at(b:Glider,t:number,out:[number,number,number]){
    const {loft}=this,{speed}=soar[loft.species],flock=loft.species==='pigeon',s=b.seed,turn=(loft.seed&1)*2-1
    // Pigeons keep together on one ring. Gulls and swifts each fly their own.
    const r=flock?loft.radius+Math.sin(t*.4+s*40)*1.6+(s-.5)*7:loft.radius*(.45+.55*((s*7.3)%1))
    const a=turn*t*speed/(flock?loft.radius:r)+(flock?(((s*13.7)%1)-.5)*7/loft.radius:s*6.28)
    const drift=flock?0:loft.radius*.35
    out[0]=loft.x+Math.sin(a)*r+Math.sin(t*.07+s*9)*drift
    out[2]=loft.z-Math.cos(a)*r+Math.cos(t*.053+s*5)*drift
    out[1]=loft.y+(loft.species==='gull'?4.5+s*9+Math.sin(t*.31+s*20)*1.8:loft.species==='swift'?1+((s*3.7)%1)*11+Math.sin(t*.8+s*20)*2.4:Math.sin(t*.23)*3+(((s*5.1)%1)-.5)*3+3)
  }
  frame(dt:number){
    const t=this.clock+=dt,{beat,glide}=soar[this.loft.species],swift=this.loft.species==='swift'
    for(const b of this.birds){
      this.at(b,t,here);this.at(b,t+.12,next);this.at(b,t+.4,later)
      b.x=here[0];b.y=here[1];b.z=here[2]
      b.yaw=Math.atan2(next[0]-here[0],here[2]-next[2])
      const run=Math.hypot(next[0]-here[0],next[2]-here[2])||1
      b.pitch=Math.atan2(next[1]-here[1],run)
      b.bank=Math.max(-.95,Math.min(.95,wrap(Math.atan2(later[0]-next[0],next[2]-later[2])-b.yaw)*2.1))
      beatWings(b,beat,glide,0,dt,t)
      if(swift){b.flap*=.8;b.hand*=.4}
    }
  }
}
const here:[number,number,number]=[0,0,0],next:[number,number,number]=[0,0,0],later:[number,number,number]=[0,0,0]

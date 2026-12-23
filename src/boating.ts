import {current} from './boatRoutes.ts'
import type {Waterway} from './waterway.ts'
import type {Point} from './types.ts'
import {clamp} from './geography.ts'

// The player's runabout: throttle, helm, inertia, current and contact. No
// scene or DOM here, so qa/boating.spec.ts can run it at any frame rate.
export type Helm={f:number;s:number}
// Contact discs along the 4.7 m hull: offset from the middle and radius.
const discs=[[-1.5,.86],[0,.92],[1.45,.72]] as const
// Full throttle settles where thrust meets drag, near 11 m/s (40 km/h).
const thrust=2.6,quadratic=.016,linear=.06,astern=.42
// A fixed step keeps contact and drift identical between displays.
const step=1/120
const flow:Point=[0,0]

export class Motorboat{
  x=0;z=0;y=0;yaw=0
  // Speed through the water along and across the keel, m/s.
  speed=0;side=0;turn=0
  throttle=0;rudder=0
  // Speed lost in the last contact, read and cleared by the sound.
  hit=0
  moored=true
  private water:Waterway
  private rest=0
  blocked:(x:number,z:number,r:number)=>boolean
  constructor(water:Waterway,blocked:(x:number,z:number,r:number)=>boolean=()=>false){
    this.water=water;this.blocked=blocked
  }
  place(x:number,z:number,yaw:number){
    this.x=x;this.z=z;this.yaw=yaw;this.y=this.water.level(x,z)??this.y
    this.speed=this.side=this.turn=this.throttle=this.rudder=this.hit=this.rest=0
    this.moored=true
  }
  clear(x:number,z:number,yaw:number){
    for(const [along,r] of discs){
      const a=x+Math.sin(yaw)*along,b=z-Math.cos(yaw)*along
      if(!this.water.free(a,b,r,1.6)||this.blocked(a,b,r))return false
    }
    return true
  }
  // Metres of water lost over the shallow edge, 0 offshore.
  get shallow(){
    const y=this.y
    return Math.max(0,y>40?y-48.5:y-14.5)
  }
  tick(dt:number,helm:Helm,rain=false){
    this.rest=Math.min(this.rest+dt,.25)
    // Leave a rounding remainder of a whole step for the next frame.
    while(this.rest>=step-1e-9){this.rest-=step;this.advance(helm,rain)}
  }
  private advance({f,s}:Helm,rain:boolean){
    if(this.moored){
      if(!f)return
      this.moored=false
    }
    const ease=(rate:number)=>1-Math.exp(-step*rate)
    this.throttle+=(clamp(f,-1,1)-this.throttle)*ease(2.8)
    this.rudder+=(clamp(s,-1,1)-this.rudder)*ease(5)
    const v=this.speed,power=this.throttle*(this.throttle<0?astern:1)*(rain?.86:1)
    // Weed and sand grip the hull over the shoal long before it grounds.
    const shoal=1+5*this.shallow
    this.speed+=step*(thrust*power-(quadratic*Math.abs(v)*v+linear*v)*shoal)
    // An outboard steers by its thrust, so the helm answers at rest under
    // power, bites best at half speed and widens the circle when planing.
    const pace=Math.abs(this.speed),bite=Math.min(1,pace/3.2)*(.95-.045*Math.min(11,pace))+.32*Math.max(0,1-pace/3)*Math.abs(this.throttle)
    const want=this.rudder*bite*(this.speed<-.15||pace<.15&&this.throttle<0?-1:1)
    this.turn+=(want-this.turn)*ease(3.4)
    const yaw=this.yaw+this.turn*step
    if(this.clear(this.x,this.z,yaw)){
      // Momentum keeps its old heading, then the keel takes it up.
      const change=yaw-this.yaw,along=this.speed,across=this.side
      this.yaw=yaw
      this.speed=along*Math.cos(change)+across*Math.sin(change)
      this.side=across*Math.cos(change)-along*Math.sin(change)
    }else this.turn*=-.2
    this.side*=Math.exp(-step*(rain?1.15:1.5))
    current(this.x,this.z,this.y,flow)
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw)
    const u=(this.speed*sin+this.side*cos+flow[0])*step,w=(-this.speed*cos+this.side*sin+flow[1])*step
    if(this.clear(this.x+u,this.z+w,this.yaw)){this.x+=u;this.z+=w}
    else{
      // Slide along the bank or the pier, losing the part pressed into it.
      const alongX=this.clear(this.x+u,this.z,this.yaw),alongZ=!alongX&&this.clear(this.x,this.z+w,this.yaw)
      const vx=(alongX?u:-u*.18)/step-flow[0]*Number(alongX),vz=(alongZ?w:-w*.18)/step-flow[1]*Number(alongZ)
      if(alongX)this.x+=u
      if(alongZ)this.z+=w
      const before=Math.hypot(this.speed,this.side)
      this.speed=vx*sin-vz*cos;this.side=vx*cos+vz*sin
      this.hit=Math.max(this.hit,before-Math.hypot(this.speed,this.side)*.9)
    }
    this.y=this.water.level(this.x,this.z)??this.y
  }
}

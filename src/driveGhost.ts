import {carProbes} from './impact.ts'

const idleMs=60000
// Active clients resend even a stationary pose every five seconds. A hidden
// tab may keep pinging while animation frames (and new poses) are suspended.
export function staleCar(now:number,lastPose:number){
  return now-lastPose>=idleMs
}

// A spawn may still be loading when the first pose reaches the city.
// Start the grace period on movement, using elapsed time even in a background tab.
export class DriveGhost {
  private idleSince?:number
  private lastFrame?:number
  private until=0
  get active(){return this.until!==0}
  spawn(){this.until=Infinity}
  update(now:number,speed:number,input:boolean,blocked:()=>boolean){
    // A frozen tab retains the speed of its last frame, even while traffic
    // has been passing through its stationary network pose.
    if(this.lastFrame!==undefined&&staleCar(now,this.lastFrame))this.spawn()
    this.lastFrame=now
    const moving=speed>=1/3.6
    this.idleSince??=now
    if(!moving&&now-this.idleSince>=idleMs)this.spawn()
    if(moving||input)this.idleSince=now
    if(this.until===Infinity&&moving)this.until=now+2000
    if(this.active&&now>=this.until&&!blocked())this.until=0
  }
  stop(now:number){this.until=0;this.idleSince=now;this.lastFrame=undefined}
}

type CarPose={x:number;y:number;z:number;yaw:number}
// The relay only knows garage-car poses. Test each end and the centre, as
// in Player.free, without holding up cars on the other level of a bridge.
export function overlappingCars(a:CarPose,b:CarPose&{model:number}){
  if(b.model<0||Math.abs(a.y-b.y)>1.85||Math.abs(a.x-b.x)>5||Math.abs(a.z-b.z)>5)return false
  const s=Math.sin(a.yaw),c=Math.cos(a.yaw),u=Math.sin(b.yaw),v=Math.cos(b.yaw)
  for(const i of carProbes)for(const j of carProbes)
    if(Math.hypot(a.x+i*s-b.x-j*u,a.z-i*c-b.z+j*v)<1.86)return true
  return false
}

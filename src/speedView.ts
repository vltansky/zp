import type {PerspectiveCamera} from 'three'
import type {Player} from './motion.ts'
import {clamp} from './geography.ts'

const preference='zp-steady-chase'
export function steadyChase(){
  try{return localStorage.getItem(preference)==='1'}catch{return false}
}
export function saveSteadyChase(steady:boolean){
  try{localStorage.setItem(preference,steady?'1':'0')}catch{/* Session only. */}
}

// Vertical degrees at 0, 50, 100 and 150 km/h. The tank already smooths
// its attack and release, so the boost does not need a second filter.
function roadLens(speed:number){
  const kmh=Math.min(150,Math.max(0,speed*3.6))
  return kmh<50?60+.06*kmh:63+.1*(kmh-50)
}

// How far the car is into open-road speed: 0 below 30 km/h, 1 from 110 km/h.
// The street blur, the wind and the falling-back camera all follow it.
export function rushAt(speed:number){
  const t=clamp((Math.abs(speed)*3.6-30)/80,0,1)
  return t*t*(3-2*t)
}
// Metres the camera falls behind by, 1.5 m at 150 km/h.
const trail=(speed:number)=>.045*clamp(speed-8,0,34)

export class SpeedView{
  private applied?:number
  private lens=60
  private load=0
  // Part of `pull` that grows with speed. It must not lift the lens.
  trail=0
  private yaw=0
  aim=0
  pull=0
  drop=0
  frame(camera:PerspectiveCamera,p:Player,dt:number,enabled:boolean,reset=false,phone=false){
    if(!enabled){
      // A jump, photo or cabin view may already own the lens.
      if(camera.fov===this.applied){
        camera.fov=62
        camera.updateProjectionMatrix()
      }
      this.applied=undefined
      this.pull=this.aim=this.drop=this.trail=0
      return
    }
    const snap=reset||this.applied===undefined
    // Aim into a sustained bend without moving the collision-tested boom.
    // Use actual rotation across the angle wrap. The chase heading trails the
    // car by rate/7.5, so the aim leads by slightly less and returns at the
    // same pace. A longer or quicker lead swings the view back after a bend.
    const delta=p.yaw-this.yaw
    this.yaw=p.yaw
    if(snap)this.aim=0
    else if(dt>0){
      const rate=Math.atan2(Math.sin(delta),Math.cos(delta))/dt,way=Math.sign(rate)
      // A slide correction should not point at the opposite pavement while
      // the body is still rotating. Every condition fades: a switch here
      // jerked the lens mid-bend and on the first pixel of mouse look.
      const steering=clamp(way*p.steer/.03,0,1)
      const grip=1-clamp((way*p.side/Math.max(5,p.speed)-.04)/.06,0,1)
      const pace=clamp((p.speed-5)/10,0,1)
      const ahead=1-clamp(Math.abs(p.view)/.3,0,1)
      const target=p.impactDelay>0?0:clamp(rate*1.3,-1.15,1.15)*steering*grip*pace*ahead
      const easing=target*this.aim>=0&&Math.abs(target)>Math.abs(this.aim)?5:7.5
      this.aim+=(target-this.aim)*(1-Math.exp(-dt*easing))
    }
    const boost=p.tank.boost
    // A phone keeps its usual lens in town and only widens with speed.
    const road=phone?Math.max(62,roadLens(p.speed)):roadLens(p.speed)
    this.lens+=(road-this.lens)*(snap?1:1-Math.exp(-dt*6))
    // The car pulls away from the lens and comes back more slowly than it left.
    const far=trail(p.speed)
    this.trail+=(far-this.trail)*(snap?1:1-Math.exp(-dt*(far>this.trail?2.6:1.8)))
    // Load transfer is already damped by handling. Subtract the sustained
    // part so the initial tug settles even while the throttle stays down.
    if(snap)this.load=p.dive
    this.load+=(p.dive-this.load)*(1-Math.exp(-dt*3))
    const surge=Math.max(-.42,Math.min(.53,22*p.dive-14*this.load))
    this.pull=surge+.48*boost+this.trail
    // Use the damped road lens so the horizon stays steady across gear
    // changes. Ease closer to the road between 70 and 130 km/h.
    const pace=Math.min(1,Math.max(0,(this.lens-65)/6))
    const rush=pace*pace*(3-2*pace)
    this.drop=.20*rush
    const wide=this.lens+2*rush
    const fov=wide+(78-wide)*boost
    if(Math.abs(camera.fov-fov)>.005){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    this.applied=camera.fov
  }
}

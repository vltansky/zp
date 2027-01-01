import type {PerspectiveCamera} from 'three'
import type {Player} from './motion.ts'
import {clamp} from './planar.ts'

const preference='zp-steady-chase'
export function steadyChase(){
  try{return localStorage.getItem(preference)==='1'}catch{return false}
}
export function saveSteadyChase(steady:boolean){
  try{localStorage.setItem(preference,steady?'1':'0')}catch{/* Session only. */}
}

// Vertical degrees: 60 at rest, 65 at 50 km/h, 73 at 90, 76 from 130. Most of
// the change falls where people drive in town. The tank already smooths its
// attack and release, so the boost does not need a second filter.
function roadLens(speed:number){
  const kmh=clamp(speed*3.6,0,130)
  return kmh<30?60+.04*kmh:kmh<90?61.2+.195*(kmh-30):72.9+.0775*(kmh-90)
}

// How far the car is into open-road speed: 0 below 20 km/h, 1 from 85 km/h.
// A bend in town is driven at 50 to 70, so it must already be felt there.
// The street blur, the wind and the falling-back camera all follow it.
export function rushAt(speed:number){
  const t=clamp((Math.abs(speed)*3.6-20)/65,0,1)
  return t*t*(3-2*t)
}
// Metres the camera falls behind by, 0.5 m at 60 km/h and 1.5 m from 120.
const trail=(speed:number)=>.06*clamp(speed-8,0,25)

export class SpeedView{
  private applied?:number
  private lens=60
  private load=0
  // Part of `pull` that grows with speed. It must not lift the lens.
  trail=0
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
      this.pull=this.drop=this.trail=0
      return
    }
    const snap=reset||this.applied===undefined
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
    // changes. Ease closer to the road between 50 and 90 km/h.
    const pace=Math.min(1,Math.max(0,(this.lens-65)/8))
    const rush=pace*pace*(3-2*pace)
    this.drop=.38*rush
    const wide=this.lens+2*rush
    const fov=wide+(84-wide)*boost
    if(Math.abs(camera.fov-fov)>.005){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    this.applied=camera.fov
  }
}

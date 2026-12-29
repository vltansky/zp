import type {PerspectiveCamera} from 'three'
import type {Player} from './motion.ts'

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

export class SpeedView{
  private applied?:number
  private lens=60
  private load=0
  private yaw=0
  aim=0
  pull=0
  drop=0
  frame(camera:PerspectiveCamera,p:Player,dt:number,enabled:boolean,reset=false){
    if(!enabled){
      // A jump, photo or cabin view may already own the lens.
      if(camera.fov===this.applied){
        camera.fov=62
        camera.updateProjectionMatrix()
      }
      this.applied=undefined
      this.pull=this.aim=this.drop=0
      return
    }
    const snap=reset||this.applied===undefined
    // Aim into a sustained bend without moving the collision-tested boom.
    // Use actual rotation across the angle wrap. A slide correction should
    // not point at the opposite pavement while the body is still rotating.
    const delta=p.yaw-this.yaw
    this.yaw=p.yaw
    if(snap||Math.abs(p.view)>.01||p.speed<=0)this.aim=0
    else if(dt>0){
      const rate=Math.atan2(Math.sin(delta),Math.cos(delta))/dt
      const turning=rate*p.steer>0&&p.steer*p.side<=0&&p.impactDelay<=0
      const pace=Math.min(1,Math.max(0,(p.speed-5)/10))
      const target=turning?Math.max(-1.15,Math.min(1.15,rate*1.6))*pace:0
      this.aim+=(target-this.aim)*(1-Math.exp(-dt*(turning?5:10)))
    }
    const boost=p.tank.boost
    this.lens+=(roadLens(p.speed)-this.lens)*(snap?1:1-Math.exp(-dt*6))
    // Load transfer is already damped by handling. Subtract the sustained
    // part so the initial tug settles even while the throttle stays down.
    if(snap)this.load=p.dive
    this.load+=(p.dive-this.load)*(1-Math.exp(-dt*3))
    const surge=Math.max(-.42,Math.min(.53,22*p.dive-14*this.load))
    this.pull=surge+.48*boost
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

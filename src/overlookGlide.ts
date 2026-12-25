import {clamp} from './geography.ts'
import {entryAltitude,mapTilt,maxAltitude} from './overlookZoom.ts'
import type {City,Point} from './types.ts'

export const mapLens=53
const minAltitude=60
// Per second. A wheel notch or key press settles in about a quarter of a second.
const settle=14
// A released drag keeps gliding and loses most of its speed in half a second.
const friction=5
// A pointer that rested this long before release was placed, not thrown.
const rested=.06

type View={x:number;z:number;heading:number;tilt:number;altitude:number}
const fields=['x','z','heading','tilt','altitude'] as const

// Where the overhead camera is and where it is going. A drag or a pinch moves
// both, so the ground stays under the finger; wheel, keys and buttons move
// only the goal and the view eases after it.
export class OverlookGlide{
  readonly now:View={x:0,z:0,heading:0,tilt:.55,altitude:entryAltitude}
  private goal:View={...this.now}
  private speed:Point=[0,0]
  private coasting=false
  constructor(private bounds:City['bounds']){}

  reset(x:number,z:number,heading:number){
    Object.assign(this.goal,{x,z,heading,tilt:.55,altitude:entryAltitude})
    Object.assign(this.now,this.goal)
    this.hold()
  }
  // A new press catches a gliding map.
  hold(){this.speed=[0,0];this.coasting=false}

  // Screen fractions of the picture height.
  pan(dx:number,dy:number){
    const [x,z]=this.ground(dx,dy)
    this.shift(this.goal,x,z)
  }
  drag(dx:number,dy:number,seconds:number){
    const [x,z]=this.ground(dx,dy)
    this.shift(this.goal,x,z);this.shift(this.now,x,z)
    const mix=1-Math.exp(-seconds*30)
    this.speed=[this.speed[0]+(x/seconds-this.speed[0])*mix,this.speed[1]+(z/seconds-this.speed[1])*mix]
  }
  release(idle:number){
    this.coasting=idle<rested&&Math.hypot(...this.speed)>this.now.altitude*.15
    if(!this.coasting)this.speed=[0,0]
  }
  turn(heading:number,tilt:number,direct:boolean){
    for(const view of direct?[this.goal,this.now]:[this.goal]){
      view.heading+=heading
      view.tilt=clamp(view.tilt+tilt,.25,.70)
    }
  }
  // Move over a point and keep the zoom and the heading.
  go(x:number,z:number){
    this.hold()
    this.shift(this.goal,x-this.goal.x,z-this.goal.z)
  }
  // Scaling the view about the point under the cursor keeps it there.
  zoom(delta:number,about:Point|undefined,direct:boolean){
    this.hold()
    for(const view of direct?[this.goal,this.now]:[this.goal]){
      const altitude=clamp(view.altitude*Math.exp(delta),minAltitude,maxAltitude),ratio=altitude/view.altitude
      view.altitude=altitude
      if(about)this.shift(view,(about[0]-view.x)*(1-ratio),(about[1]-view.z)*(1-ratio))
    }
  }
  step(dt:number,instant:boolean){
    const {now,goal}=this
    if(this.coasting&&!instant){
      const [vx,vz]=this.speed,fade=Math.exp(-friction*dt),run=(1-fade)/friction
      this.shift(goal,vx*run,vz*run);this.shift(now,vx*run,vz*run)
      this.speed=[vx*fade,vz*fade]
      if(Math.hypot(...this.speed)<now.altitude*.01)this.hold()
    }
    // Equal rates keep a zoom about a point straight. Snap at the end, so a
    // resting view stops redrawing its labels and shadows.
    const k=1-Math.exp(-settle*dt),size=now.altitude
    const near=Math.hypot(goal.x-now.x,goal.z-now.z,goal.altitude-now.altitude)<size*5e-4
      &&Math.abs(goal.heading-now.heading)+Math.abs(goal.tilt-now.tilt)<5e-4
    for(const field of fields)now[field]=instant||near?goal[field]:now[field]+(goal[field]-now[field])*k
  }

  private ground(dx:number,dy:number):Point{
    const {altitude,heading,tilt}=this.now
    // The lens looks along the slope, so the view is farther than it is high.
    const lean=Math.cos(mapTilt(tilt,altitude))
    const scale=2*altitude/lean*Math.tan(mapLens*Math.PI/360),along=dy/lean
    const s=Math.sin(heading),c=Math.cos(heading)
    return [(-dx*c+along*s)*scale,(-dx*s-along*c)*scale]
  }
  private shift(view:View,x:number,z:number){
    const [left,top,right,bottom]=this.bounds
    view.x=clamp(view.x+x,left,right)
    view.z=clamp(view.z+z,top,bottom)
  }
}

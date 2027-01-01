import type {World} from './geography.ts'
import {clamp} from './planar.ts'
import {current} from './boatRoutes.ts'
import {climbReach,tuck,type Climb,type Vault} from './fenceClimb.ts'
import type {Point} from './types.ts'

// Swimming on foot. The map has a water surface and no river bed, so the
// depth near a bank is a guess: the feet sink over the last few metres, and
// beside a quay or a pier it is deep at once. No scene or DOM here,
// qa/swimming.spec.ts runs it in Node.
export const swimPace={easy:1.35,fast:2.3}
// Feet below the surface with the chin at the water, and the depth where the
// feet leave the bottom.
export const afloat=1.5
const wading=1.05
// Height a swimmer can pull up to from the water. A fence on top counts.
export const haulReach=2.2
const step=.5
// Water spilling over a dam crest or a sluice is not a way to swim.
const spill=.7
const smooth=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const ring=Array.from({length:8},(_,i)=>[Math.sin(i*Math.PI/4),Math.cos(i*Math.PI/4)] as const)

// What the body does: shared by the player and the people seen online.
export class Stroke{
  // One full cycle is 1. `lean` runs from upright to flat, `fast` from
  // breaststroke to crawl, `deep` from standing to floating.
  phase=0;lean=0;fast=0;deep=0
  // Arm pulls so far, for the sound and the spray.
  pulls=0
  update(dt:number,pace:number,depth:number){
    const ease=(rate:number)=>1-Math.exp(-dt*rate)
    this.deep=smooth((depth-wading+.15)/.35)
    this.lean+=((pace>.6?1:0)*this.deep-this.lean)*ease(2.6)
    this.fast+=((pace>1.75?1:0)-this.fast)*ease(3)
    const before=Math.floor(this.phase*(this.fast>.5?2:1))
    this.phase+=dt*(.42+.33*this.fast+.1*Math.min(1,pace))
    if(Math.floor(this.phase*(this.fast>.5?2:1))!==before&&this.lean>.5)this.pulls++
    if(this.phase>=1024)this.phase-=1024
  }
}

type Swimmer={
  world:World;x:number;z:number;y:number;yaw:number;speed:number;side:number
  free:(x:number,z:number,driving?:boolean,yaw?:number,moving?:boolean,climb?:Climb)=>boolean
  craft?:{afloat:(x:number,z:number,r:number)=>{x:number;z:number;yaw:number}|undefined}
}
export type Outcome={vault:Vault}|{floor:number}|undefined

export class Swim{
  readonly stroke=new Stroke()
  surface:number
  depth:number
  // Below the floating position after a jump, metres and metres a second.
  private dip=0
  private fall=0
  // Force of the entry, and the time spent pushing without moving.
  readonly splash:number
  held=0
  private probe?:{x:number;z:number;depth:number}
  constructor(p:Swimmer,falling:number){
    this.surface=p.world.height(p.x,p.z)
    this.splash=falling
    this.fall=Math.min(falling,14)*.55
    this.depth=falling>1?this.shelf(p):Math.min(.3,this.shelf(p))
  }
  get floating(){return this.depth>wading}
  // Depth under the feet by the distance to the nearest low bank.
  private shelf(p:Swimmer){
    const last=this.probe
    if(last&&Math.hypot(p.x-last.x,p.z-last.z)<.2)return last.depth
    const w=p.world,top=w.height(p.x,p.z)
    const bank=(d:number)=>ring.some(([u,v])=>{
      const x=p.x+u*d,z=p.z+v*d
      return !w.wet(x,z,top-afloat)&&!w.pierStep(x,z)&&Math.abs(w.ground(x,z,top)-top)<step
    })
    const gap=[.4,1.1,1.8,2.5,3.2].find(bank)
    const depth=gap===undefined?afloat:.12+(afloat-.12)*smooth((gap-.4)/3.4)
    this.probe={x:p.x,z:p.z,depth}
    return depth
  }
  // Ground, a quay or a fence straight ahead that can be climbed out onto.
  private climbOut(p:Swimmer,u:number,v:number):Vault|undefined{
    const w=p.world,climb:Climb={top:0}
    let high=this.surface
    for(let length=.1;length<2.2;length+=.1){
      const x=p.x+u*length,z=p.z+v*length
      if(!p.free(x,z,false,p.yaw,true,climb))return
      if(w.wet(x,z,p.y)&&!w.pierStep(x,z))continue
      const floor=w.ground(x,z,this.surface)
      high=Math.max(high,floor)
      if(high-this.surface>haulReach)return
      if(!p.free(x,z))continue
      const top=climb.top?high+climb.top:floor+tuck
      if(top-this.surface>climbReach+tuck||floor<this.surface-spill)return
      return {x:p.x,z:p.z,u,v,length,top,done:0,pace:1.9}
    }
  }
  // One movement. Returns the ground stepped onto, or a climb out.
  private move(p:Swimmer,dx:number,dz:number):Outcome|false{
    const w=p.world,x=p.x+dx,z=p.z+dz
    if(p.craft?.afloat(x,z,.35)||!p.free(x,z,false,p.yaw,true))return false
    if(w.wet(x,z,p.y)&&!w.pierStep(x,z)){
      if(Math.abs(w.height(x,z)-this.surface)>spill)return false
      p.x=x;p.z=z
      return
    }
    const floor=w.ground(x,z,this.surface)
    // Anything higher than a step is climbed, see climbOut.
    if(floor-p.y>step+.15||floor<this.surface-spill)return false
    p.x=x;p.z=z
    return {floor}
  }
  tick(p:Swimmer,dt:number,f:number,s:number,fast:boolean):Outcome{
    const w=p.world,x0=p.x,z0=p.z
    const swim=fast?swimPace.fast:swimPace.easy,walk=1.7-.75*this.depth/wading
    const pace=(this.floating?swim:Math.max(.9,walk)*(fast?1.35:1))/Math.max(1,Math.hypot(f,s))
    // Backwards and sideways the body turns first, so every way is as fast.
    const gain=1-Math.exp(-dt*(this.floating?2.4:6))
    p.speed+=(f*pace-p.speed)*gain;p.side+=(s*pace-p.side)*gain
    current(p.x,p.z,this.surface,flow)
    const drift=smooth((this.depth-wading)/.4)
    const u=p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw),v=-p.speed*Math.cos(p.yaw)+p.side*Math.sin(p.yaw)
    const dx=(u+flow[0]*drift)*dt,dz=(v+flow[1]*drift)*dt
    let out=this.move(p,dx,dz)
    if(out===false&&(f||s)){
      const aim=p.yaw+Math.atan2(s,f),vault=this.climbOut(p,Math.sin(aim),-Math.cos(aim))
      if(vault)return {vault}
    }
    if(out===false)out=this.move(p,dx,0)
    if(out===false)out=this.move(p,0,dz)
    if(out===false){p.speed*=1-gain;p.side*=1-gain}
    if(out)return out
    this.shove(p,dt)
    const went=Math.hypot(p.x-x0,p.z-z0)/dt
    this.held=(f||s)&&went<.12?this.held+dt:0
    this.surface=w.height(p.x,p.z)
    this.depth+=(this.shelf(p)-this.depth)*(1-Math.exp(-dt*5))
    this.fall+=(-11*this.dip-5*this.fall)*dt
    this.dip=Math.max(0,this.dip+this.fall*dt)
    p.y=this.surface-this.depth-this.dip
    this.stroke.update(dt,Math.hypot(p.speed,p.side),this.depth)
  }
  // A passing hull pushes the swimmer out to its nearer side.
  private shove(p:Swimmer,dt:number){
    const b=p.craft?.afloat(p.x,p.z,.3)
    if(!b)return
    const u=Math.cos(b.yaw),v=Math.sin(b.yaw),side=(p.x-b.x)*u+(p.z-b.z)*v<0?-1:1
    for(const way of [side,-side]){
      const x=p.x+u*way*4*dt,z=p.z+v*way*4*dt
      if(p.free(x,z,false,p.yaw,true)&&p.world.wet(x,z,p.y)){p.x=x;p.z=z;return}
    }
  }
}
const flow:Point=[0,0]

// The closest open ground, first at the height of the water, then any.
export function nearestBank(p:Swimmer,open:(x:number,z:number)=>boolean){
  const w=p.world,top=w.height(p.x,p.z),[l,t,r,b]=w.city.bounds
  for(const [far,rise] of [[500,3],[2600,3],[2600,80]])for(let d=1;d<far;d+=Math.max(.7,d*.03)){
    const n=Math.min(96,Math.max(12,Math.ceil(d*2.2)))
    for(let k=0;k<n;k++){
      const a=k/n*Math.PI*2,x=p.x+Math.sin(a)*d,z=p.z-Math.cos(a)*d
      if(x<l+3||x>r-3||z<t+3||z>b-3||w.wet(x,z,top))continue
      const y=w.ground(x,z,top)
      if(Math.abs(y-top)<rise&&open(x,z))return {x,z,y}
    }
  }
}

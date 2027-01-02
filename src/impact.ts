import {tip} from './crashRoll.ts'
import {carImpulse,carInertia,contactPatch,type Hull,type Patch} from './carContact.ts'
import type {Player} from './motion.ts'
import {sentModel} from './sharedRide.ts'

// One hit that was hard enough to notice. `strength` is the speed in m/s the
// car lost along the contact, `x` and `z` point from it into the obstacle.
type Point={readonly x:number;readonly z:number}
export type Impact={readonly contact?:Point;readonly spin?:number;readonly strength:number;readonly x:number;readonly z:number;readonly metal?:boolean;readonly kind:'wall'|'car'|'bus'|'tram'|'prop'}
// Every hit is a new object. The camera, the sound and the haptics each keep
// their own reader. Whatever happened before the first look is old news.
export function impacts(){
  let last:Impact|undefined,ready=false
  return (now:Impact|undefined)=>{
    const fresh=ready&&now!==last
    last=now;ready=true
    return fresh?now:undefined
  }
}

// `push` hands a velocity change to a body that can be moved, at the
// probe disc that touched it.
export type Scrape={x:number;z:number;vx:number;vz:number;pan:number;speed:number;left:number}
export type Target={hull?:Hull;probe?:Point;strike?:(power:number,nx:number,nz:number)=>boolean,metal?:boolean,mass:number;vx?:number;vz?:number;axis?:readonly [number,number];push?:(ix:number,iz:number,point?:Point)=>void}

// A body held to a line, a tram on its rails, only gives way along `axis`.
// Seen along a contact normal its mass grows as 1/cos² of the angle between
// them, until a side-on hit meets the rails as a wall.
export function railMass(t:{mass:number;axis?:readonly [number,number]},nx:number,nz:number){
  if(!t.axis)return t.mass
  const c=nx*t.axis[0]+nz*t.axis[1]
  return c*c<.004?Infinity:t.mass/(c*c)
}

// Relative arcade weights follow the garage order, then the BMW and the Audi. A fixed boundary has
// effectively infinite mass, even when it is a narrow post.
export const mass=[1.05,1,.78,1.25,.72,.65,1.1,1.45,1.55]

const heft=(p:Player)=>p.bulk?.mass??(mass[sentModel(p.model,p.borrowed?.model)]??mass[p.model])
// A bus rocks on its springs and stays on its wheels.
function rock(p:Player,lateral:number,threshold:number){if(!p.bulk)tip(p,lateral,threshold)}

// The weights in traffic.ts, trams.ts and blockContact.ts tell bodies apart.
const kind=(t?:Target):Impact['kind']=>!t?'wall':t.axis?'tram':t.mass<.5?'prop':t.mass>=3?'bus':'car'

// A parking nudge barely separates the cars. At high closing speeds the
// panels absorb the excess instead of launching both cars apart.
function rebound(closing:number){
  return Math.min(6,closing*Math.min(.34,.025*closing))
}
const feedbackTime=.25
export const carProbes=[0,1.17,-1.17] as const

// Use the contact normal while the heading still belongs to the collision.
// Count only new impacts so repeated sweep probes never stack one hit.
function recordImpact(p:Player,hit:Impact){
  p.impact=hit
  if(hit.kind==='prop')return
  const front=hit.x*Math.sin(p.yaw)-hit.z*Math.cos(p.yaw)
  p.engineDamage.strike(p.model,hit.strength*front)
}

// The cooldown filters repeated thuds from the same pair, never momentum.
// A rear-quarter hit has a long lever arm on the victim even when the
// striking car is still heading nearly straight.
function hitVehicle(p:Player,vx:number,vz:number,point:Patch,target:Target,hull:Hull){
  const m=heft(p),{nx,nz}=point
  const j=carImpulse(point,p.x,p.z,vx,vz,p.collisionSpin,m,p.bulk?.inertia??carInertia,hull,target.vx??0,target.vz??0,target.mass)
  const speed=Math.abs(j.slip),s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  if(speed>3&&j.closing>=0&&j.closing<speed*.75){
    const scrape=p.scrape??={x:0,z:0,vx:0,vz:0,pan:0,speed:0,left:0}
    scrape.x=point.x;scrape.z=point.z
    scrape.vx=nz*j.slip;scrape.vz=-nx*j.slip
    scrape.pan=nx*c+nz*s;scrape.speed=speed;scrape.left=.09
  }
  if(j.closing<=0)return
  target.push!(j.ix/target.mass,j.iz/target.mass,point)
  const x=vx-j.ix/m,z=vz-j.iz/m
  const hit=(j.ix*nx+j.iz*nz)/m
  // Saturate progressively, so large corner hits still differ. Retain
  // the old angular velocity for an immediate second impact.
  if(hit>.5||p.collisionSpin){
    const rate=p.collisionSpin+j.turn
    p.collisionSpin=rate/(1+Math.abs(j.turn)/3.6)
  }
  if(hit>3)rock(p,-(j.ix*c+j.iz*s)/m,target.mass>=3?14:19)
  if(hit>3&&(!p.impactDelay||p.lastVehicle!==hull.id)){
    p.impactDelay=feedbackTime;p.lastVehicle=hull.id
    recordImpact(p,{strength:hit,x:nx,z:nz,kind:kind(target),contact:point,spin:p.collisionSpin})
    p.dive=-Math.sign(p.speed)*Math.min(.09,hit*.005)
  }
  p.speed=x*s-z*c;p.side=x*c+z*s
}
// A moving body met this car, not the other way round.
export function struck(p:Player,point:Patch,target:Target,hull:Hull){
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  hitVehicle(p,s*p.speed+c*p.side,s*p.side-c*p.speed,point,target,hull)
}
function respond(p:Player,vx:number,vz:number,nx:number,nz:number,target?:Target){
  const normal=Math.max(0,vx*nx+vz*nz)
  const closing=Math.max(0,normal-(target?.vx??0)*nx-(target?.vz??0)*nz)
  if(target?.strike){
    const down=target.strike(closing*heft(p),nx,nz)
    if(down){
      // Feedback follows the contact speed while only the prop's momentum
      // comes out of the car. Keep the tangent for glancing blows.
      const loss=closing*target.mass/(heft(p)+target.mass)
      if(!p.impactDelay){
        p.impactDelay=.16
        p.impact={strength:Math.min(13,closing*.55),x:nx,z:nz,kind:'prop',metal:target.metal}
      }
      const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
      p.speed=(vx-nx*loss)*s-(vz-nz*loss)*c
      p.side=(vx-nx*loss)*c+(vz-nz*loss)*s
      return true
    }
    target=undefined
  }
  const weight=target?railMass(target,nx,nz):Infinity
  const share=Number.isFinite(weight)?weight/(heft(p)+weight):1
  const hit=closing*share
  if(hit>3&&!p.impactDelay){
    p.impactDelay=feedbackTime
    // Keep the struck disc in world space even if the car rebounds before rendering.
    const probe=target?.probe
    const contact=probe&&{x:probe.x+p.girth*nx,z:probe.z+p.girth*nz}
    const body=kind(target)
    if(body==='car'||body==='bus')rock(p,-hit*(nx*Math.cos(p.yaw)+nz*Math.sin(p.yaw)),body==='bus'?14:19)
    // Signed lever arm about the player's centre. A blow to a rear corner
    // turns the nose the opposite way from a blow to the front corner.
    const arm=probe?(probe.z-p.z)*nx-(probe.x-p.x)*nz:0
    const spin=body==='car'||body==='bus'?Math.max(-1.9,Math.min(1.9,arm*(hit-3)*.32)):0
    if(spin)p.collisionSpin=spin
    p.lastVehicle=undefined
    recordImpact(p,{strength:hit,x:nx,z:nz,kind:body,contact,spin})
    p.dive=-Math.sign(p.speed)*Math.min(.09,hit*.005)
  }
  if(target?.push&&Number.isFinite(weight)){
    // Exchange momentum along the normal. The other car leaves faster than
    // the player follows, so the next sweep finds it gone and the push
    // continues. A body moving away already costs no speed at all.
    if(closing>0){
      const own=heft(p),sum=own+weight
      const j=closing+(kind(target)==='car'?rebound(closing):.25*closing)
      target.push(nx*j*own/sum,nz*j*own/sum)
      const x=vx-nx*j*share,z=vz-nz*j*share
      const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
      p.speed=x*s-z*c
      p.side=x*c+z*s
    }
    return true
  }
  // Traffic owns the other car's trajectory. Never propel the player
  // through a stopped car or launch it backwards with an oncoming bus.
  // Bias a slide outward by the angular probe error. Otherwise rounding
  // can reject the remaining tangent for several consecutive frames.
  // On a shallow wall scrape let the nose follow the free tangent.
  // Check the full footprint before rotating and preserve world velocity.
  const scrape=p.sport&&!target&&p.speed>5&&normal>0&&normal<p.speed*.48
  if(scrape){
    const cross=nx*Math.cos(p.yaw)+nz*Math.sin(p.yaw)
    const into=nx*Math.sin(p.yaw)-nz*Math.cos(p.yaw)
    if(into>0){
      const yaw=p.yaw-Math.sign(cross)*Math.min(.07,into*.6)
      if(p.clear(p.x,p.z,yaw))p.yaw=yaw
    }
  }
  const bounce=scrape?Math.min(.38,normal*.09):hit>3?Math.min(2,hit*.14):Math.abs(vx*nz-vz*nx)*.002
  const impulse=normal+bounce
  const x=vx-nx*impulse,z=vz-nz*impulse
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  p.speed=x*s-z*c
  p.side=x*c+z*s
  if(Math.hypot(x,z)<.025)p.speed=p.side=p.skid=p.slip=0
  return false
}

// Bracket both tangent directions around the last free pose. This also
// covers procedural barriers whose collision API only returns a boolean.
function resolve(p:Player,dx:number,dz:number,dt:number){
  let lo=0,hi=1
  for(let i=0;i<10;i++){
    const t=(lo+hi)/2
    if(p.clear(p.x+dx*t,p.z+dz*t))lo=t
    else hi=t
  }
  p.x+=lo*dx;p.z+=lo*dz
  const target=p.targetAt(p.x+dx*(hi-lo),p.z+dz*(hi-lo))
  if(target?.hull&&target.push){
    const point=contactPatch(p.x,p.z,Math.sin(p.yaw),-Math.cos(p.yaw),p.discs,p.girth,target.hull)
    if(point){
      hitVehicle(p,dx/dt,dz/dt,point,target,target.hull)
      finishStep(p,dt*(1-lo))
      return
    }
  }
  const length=Math.hypot(dx,dz),u=dx/length,v=dz/length
  const clear=(angle:number)=>{
    const a=.012*Math.cos(angle),b=.012*Math.sin(angle)
    return p.clear(p.x+u*a-v*b,p.z+v*a+u*b)
  }
  if(!clear(Math.PI)||clear(0)){
    if(!respond(p,dx/dt,dz/dt,u,v,target))p.speed=p.side=p.slip=p.skid=0
    return
  }
  function tangent(sign:number){
    let blocked=0,free=Math.PI
    for(let i=0;i<10;i++){
      const mid=(blocked+free)*.5
      if(clear(sign*mid))free=mid
      else blocked=mid
    }
    return sign*free
  }
  const angle=(tangent(1)+tangent(-1))*.5
  const a=Math.cos(angle),b=Math.sin(angle)
  respond(p,dx/dt,dz/dt,u*a-v*b,v*a+u*b,target)
  finishStep(p,dt*(1-lo))
}

function finishStep(p:Player,remaining:number){
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  const x=p.x+(s*p.speed+c*p.side)*remaining,z=p.z+(s*p.side-c*p.speed)*remaining
  if(p.clear(x,z)){p.x=x;p.z=z}
}

// Integrate exponential grip recovery exactly. Countersteering catches
// the skid sooner. Rotate the chassis without rotating its world velocity.
function recoil(p:Player,dt:number,grip:number,steer:number){
  const rate=p.collisionSpin
  const damping=Math.max(3,7.8*grip*grip)+(rate*steer<0?4*Math.abs(steer):0)
  const next=rate*Math.exp(-dt*damping)
  const angle=(rate-next)/damping
  p.collisionSpin=Math.abs(next)<.01?0:next
  if(!p.clear(p.x,p.z,p.yaw+angle))return
  const c=Math.cos(angle),s=Math.sin(angle),speed=p.speed
  p.yaw+=angle
  p.speed=c*speed+s*p.side
  p.side=c*p.side-s*speed
}

export function advance(p:Player,dt:number,grip=1,steer=0){
  if(p.collisionSpin)recoil(p,dt,grip,steer)
  if(p.scrape&&(p.scrape.left-=dt)<=0)p.scrape=undefined
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  const steps=Math.ceil(Math.hypot(p.speed,p.side)*dt/.4)
  if(p.impactDelay){
    p.impactDelay=Math.max(0,p.impactDelay-dt)
    if(!p.impactDelay)p.lastVehicle=undefined
  }
  for(let i=0;i<steps;i++){
    const dx=(p.speed*s+p.side*c)*dt/steps,dz=(p.side*s-p.speed*c)*dt/steps
    if(!dx&&!dz)break
    if(p.clear(p.x+dx,p.z+dz)){p.x+=dx;p.z+=dz}
    else{p.contacts++;resolve(p,dx,dz,dt/steps)}
    p.touch()
  }
}

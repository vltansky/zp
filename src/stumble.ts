import type {Person} from './footTraffic.ts'
import type {Player} from './motion.ts'
import type {World} from './geography.ts'
import {pivotStep} from './pivot.ts'
import type {Approach} from './passing.ts'
import type {Driver} from './trafficLook.ts'

export type Vehicle=Pick<Player,'x'|'z'|'yaw'|'speed'|'side'|'drive'>
export type Reaction={
  x:number;z:number;dx:number;dz:number;strength:number;age:number;duration:number
  blocked:boolean;turn:number;startBlend:number;hit?:boolean;fall?:boolean
}
type Clear=(x:number,z:number,w:Person)=>boolean
export const travel=(t:number)=>1-Math.max(0,1-t/.62)**2
export const fallTravel=(t:number)=>1-Math.max(0,1-t/.30)**2
export const reach=1.72
export const fallReach=2.35

// World-space pitch angle and vertical lift for a knocked-down pedestrian:
// tumble onto the ground (0..0.30), lie flat (0.30..0.80), then push back up (0.80..1).
export function fallPose(hit:Reaction){
  if(!hit.fall||hit.age>=hit.duration)return {tilt:0,lift:0}
  const u=hit.age/hit.duration
  const smooth=(x:number)=>{const c=Math.max(0,Math.min(1,x));return c*c*(3-2*c)}
  const down=smooth(u/.26)
  const rise=smooth((u-.8)/.2)
  const tilt=Math.PI*.48*down*(1-rise)
  const arc=u<.3?.65*hit.strength*Math.sin(Math.PI*u/.3):0
  const rest=.14*Math.sin(tilt)
  return {tilt,lift:arc+rest}
}

// One actor owns one response across all three bumper samples, including
// repeated substeps while a stationary vehicle is still touching them.
export function contact(people:Person[],p:Vehicle,x:number,z:number,r:number,y:number){
  if(!p.drive)return false
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  const vx=p.speed*s+p.side*c,vz=p.side*s-p.speed*c,speed=Math.hypot(vx,vz)
  let touched=false
  for(const w of people){
    if(w.seated||w.ride||w.edge.crossing||Math.abs(w.y-y)>.9)continue
    const dx=w.x-x,dz=w.z-z
    if(dx*dx+dz*dz>=(r+.31)**2)continue
    touched=true
    if(w.reaction?.hit||speed<.18)continue
    const d=Math.hypot(dx,dz)
    const nx=d>.001?dx/d:vx/speed,nz=d>.001?dz/d:vz/speed
    const closing=nx*vx+nz*vz
    if(closing<=.04)continue
    const strength=Math.min(1,.085+closing*.082)
    const fall=closing>=1.2
    // Deflect toward the nearer flank. A centred strike uses a stable
    // side per actor and never chooses a fresh direction on later frames.
    const side=Math.sign((w.x-p.x)*c+(w.z-p.z)*s)||((w.seed&1)?1:-1)
    const angle=Math.atan2(nx+.28*vx/speed+side*c*1.64*strength,nz+.28*vz/speed+side*s*1.64*strength)
    const homeX=w.reaction?w.reaction.x:w.x,homeZ=w.reaction?w.reaction.z:w.z
    w.reaction={x:homeX,z:homeZ,age:0,strength,dx:Math.sin(angle),dz:Math.cos(angle),
      duration:fall?1.85+.45*strength:.7+.49*strength,turn:angle-w.heading,blocked:false,startBlend:w.blend,hit:true,fall}
    w.speed=w.pause=0
    w.pivot=undefined
    w.starting=false
  }
  return touched
}

// Jump clear sideways: a short reaction of the walker's own, before anything
// touches them. They walk back to their place afterwards.
function jump(w:Person,vx:number,vz:number,off:number,wide:number,clear:Clear){
  const side=Math.sign(off)||1
  // The far side is only worth it from the middle of the bonnet.
  for(const s of Math.abs(off)<.3?[side,-side]:[side]){
    const strength=Math.min(1,(wide-off*s)/(reach*w.scale)),far=reach*w.scale*strength
    const dx=s*vz,dz=-s*vx
    if(!clear(w.x+dx*far*.5,w.z+dz*far*.5,w)||!clear(w.x+dx*far,w.z+dz*far,w))continue
    w.reaction={x:w.x,z:w.z,age:0,strength,dx,dz,duration:.7+.49*strength,
      turn:Math.atan2(dx,dz)-w.heading,blocked:false,startBlend:w.blend}
    w.speed=w.pause=0
    w.pivot=undefined
    w.starting=false
    return
  }
}
const fixed=(w:Person)=>w.reaction||w.ride||w.seated||w.edge.crossing||w.post?.stall

// A snowball or a ball in the back: a short stagger with the push.
export function bump(w:Person,u:number,v:number){
  if(fixed(w))return
  w.reaction={x:w.x,z:w.z,age:0,strength:.17,dx:u,dz:v,duration:.75,
    turn:Math.atan2(u,v)-w.heading,blocked:false,startBlend:w.blend}
  w.speed=w.pause=0
  w.pivot=undefined
  w.starting=false
}

// A car about to run somebody over. Those walking along the kerb have already
// stepped aside on their own strip where it is wide enough, see passing.ts.
export function leap(w:Person,p:Driver,car:Approach,clear:Clear){
  const dx=w.x-p.x,dz=w.z-p.z,{vx,vz,speed,stop}=car
  const ahead=dx*vx+dz*vz
  if(ahead<1||ahead>2.4+speed*.8||fixed(w)||p.y!==undefined&&Math.abs(p.y-w.y)>.9)return
  const side=dx*vz-dz*vx,gap=ahead-2.4
  // Quicker people jump sooner, the slowest only just make it.
  if(Math.abs(side)>1.3||stop<gap||gap>speed*(.5+(w.seed>>>7)%6*.05))return
  // Leave it to the step along the strip while there is time for one.
  if(w.speed>.1&&!w.edge.access&&w.edge.r.w>1.5&&Math.abs(Math.cos(w.heading)*vz+Math.sin(w.heading)*vx)>.98&&Math.abs(side)>.08&&gap>speed*.3)return
  jump(w,vx,vz,side,1.75,clear)
}

// A horn from a car that is standing or creeping: whoever is in front of the
// bonnet gets out of the way.
export function makeWay(w:Person,p:Driver,clear:Clear){
  if(!p.drive||p.belowStreet||fixed(w)||p.y!==undefined&&Math.abs(p.y-w.y)>1.85)return
  const vx=Math.sin(p.yaw),vz=-Math.cos(p.yaw),dx=w.x-p.x,dz=w.z-p.z
  const ahead=dx*vx+dz*vz,side=dx*vz-dz*vx
  if(ahead<1.5||ahead>7.5||Math.abs(side)>1.35||Math.abs(p.speed??0)>6)return
  jump(w,vx,vz,side,1.85,clear)
}

export function recover(w:Person,world:World,dt:number,clear:Clear,occupied:(x:number,z:number)=>boolean){
  const hit=w.reaction!
  const start=hit.age/hit.duration
  hit.age+=dt
  const t=hit.age/hit.duration
  function move(dx:number,dz:number,returning:boolean){
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.055))
    for(let i=0;i<n;i++){
      const x=w.x+dx/n,z=w.z+dz/n,y=world.ground(x,z)
      if(Math.abs(y-w.y)>.12||!clear(x,z,w)||returning&&occupied(x,z))return false
      w.x=x;w.y=y;w.z=z
    }
    return true
  }
  if(start<1){
    const curve=hit.fall?fallTravel:travel
    const span=hit.fall?fallReach:reach
    const distance=(curve(t)-curve(start))*span*w.scale*hit.strength
    if(distance>0&&!hit.blocked&&!move(distance*hit.dx,distance*hit.dz,false))hit.blocked=true
    w.blend=0
    return
  }
  // Keep the original path cursor until the actor has actually walked
  // back. A car parked on that point must not cause a snap through it.
  const dx=hit.x-w.x,dz=hit.z-w.z,d=Math.hypot(dx,dz)
  if(d<.0001){
    w.speed=w.blend=0
    if(!occupied(w.x,w.z))w.reaction=undefined
    return
  }
  if(occupied(hit.x,hit.z)){
    w.speed=0
    w.blend=Math.max(0,w.blend-dt*5)
    return
  }
  const delta=Math.atan2(dx,dz)-w.heading,angle=Math.atan2(Math.sin(delta),Math.cos(delta))
  if(pivotStep(w,angle,dt))return
  w.heading+=angle*(1-Math.exp(-dt*14))
  const step=Math.min(d,dt*Math.min(w.cruise,w.speed+dt*4,Math.sqrt(6*d)))
  if(move(dx*step/d,dz*step/d,true)){
    w.speed=step/dt
    w.phase+=step/w.scale
    w.blend=Math.min(1,w.speed/1.05)
  }else{
    w.speed=0
    w.blend=Math.max(0,w.blend-dt*5)
  }
}

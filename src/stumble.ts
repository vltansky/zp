import type {Person} from './footTraffic.ts'
import type {Player} from './motion.ts'
import type {World} from './geography.ts'
import {pivotStep} from './pivot.ts'

export type Vehicle=Pick<Player,'x'|'z'|'yaw'|'speed'|'side'|'drive'>
export type Reaction={
  x:number;z:number;dx:number;dz:number;strength:number;age:number;duration:number
  blocked:boolean;turn:number;startBlend:number
}
type Clear=(x:number,z:number,w:Person)=>boolean
export const travel=(t:number)=>1-Math.max(0,1-t/.62)**2
export const reach=1.72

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
    if(w.reaction||speed<.18)continue
    const d=Math.hypot(dx,dz)
    const nx=d>.001?dx/d:vx/speed,nz=d>.001?dz/d:vz/speed
    const closing=nx*vx+nz*vz
    if(closing<=.04)continue
    const strength=Math.min(1,.085+closing*.082)
    // Deflect toward the nearer flank. A centred strike uses a stable
    // side per actor and never chooses a fresh direction on later frames.
    const side=Math.sign((w.x-p.x)*c+(w.z-p.z)*s)||((w.seed&1)?1:-1)
    const angle=Math.atan2(nx+.28*vx/speed+side*c*1.64*strength,nz+.28*vz/speed+side*s*1.64*strength)
    w.reaction={x:w.x,z:w.z,age:0,strength,dx:Math.sin(angle),dz:Math.cos(angle),
      duration:.7+.49*strength,turn:angle-w.heading,blocked:false,startBlend:w.blend}
    w.speed=w.pause=0
    w.pivot=undefined
    w.starting=false
  }
  return touched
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
    const distance=(travel(t)-travel(start))*reach*w.scale*hit.strength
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

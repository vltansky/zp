import {shoeCheck} from './shoeCheck.ts'
import {stand} from './standing.ts'
import {longBody} from './bulk.ts'
import type {Step} from './footPaths.ts'
import type {Point} from './types.ts'
import {vehiclePose} from './vehiclePose.ts'
import {MathUtils,Matrix4,Vector3} from 'three'
import type {Motorist} from './traffic.ts'
import type {Person} from './footTraffic.ts'
import type {World} from './geography.ts'
import {doorOpenings,shuttleDoor} from './busDoors.ts'

export type Ride={
  mount:Matrix4;car:Motorist;phase:'approach'|'climb'|'aboard';t:number
  startX:number;startZ:number;endX:number;endZ:number;seconds:number
  exit?:{step:Step;turn:number;returning:boolean}
  retry?:number
  aisle?:number;blocked:number;retreating:boolean;stop:number;look?:number;waiting:number
}
const smooth=MathUtils.smoothstep
export const maxShuttleScale=.994
export const entryTime=1.94
export const opening=(coach:boolean)=>coach?doorOpenings[0][0]:shuttleDoor+.04
export const stance=(coach:boolean)=>coach?1.50:1.34
export const floor=(coach:boolean)=>coach?.692:.61

// Coordinates relative to the last planted stance outside the door.
// The pelvis and both foot targets use the same travel as the world root.
export function entryRoot(t:number,coach:boolean){
  return {
    forward:(stance(coach)-.08)*smooth(t,.115,.96),
    up:.445*smooth(t,.259,.535)+(floor(coach)-.445)*smooth(t,.56,.86)
  }
}

export const entryTurn=(t:number)=>-1.25*smooth(t,.82,1)
export const treadHeight=(coach:boolean)=>coach?.454:.517
export const treadDepth=(coach:boolean)=>stance(coach)-(coach?1.08:.925)
const upAxis=new Vector3(0,1,0)

// The final foot lands before the body finishes turning. Express the
// cabin stance in the rotating frame so it meets the idle clip exactly.
export function landing(t:number,coach:boolean,side:number,breadth=1,scale=1){
  const foot=new Vector3(stand(side).x*breadth,0,stand(side).z*scale).applyAxisAngle(upAxis,entryTurn(1))
  foot.z+=stance(coach)-.08-entryRoot(t,coach).forward
  return foot.applyAxisAngle(upAxis,-entryTurn(t))
}

// Scale Sam around the planted sole, not around the moving pelvis.
// Transfer support only when both feet are in flight. Keep ride.mount
// untouched because the vehicle and collision tests use the physical root.
export function entryPlacement(out:Matrix4,mount:Matrix4,t:number,coach:boolean,scale:number,breadth:number,exit=false){
  const {up,forward}=entryRoot(t,coach)
  const step=smooth(t,.234,.29),deck=smooth(t,.55,.605)
  const height=MathUtils.lerp(step*treadHeight(coach),floor(coach),deck)
  const depth=MathUtils.lerp(step*treadDepth(coach),stance(coach)-.62,deck)
  const delta=new Vector3(0,(height-up)*(1-scale),(depth-forward)*(1-scale))
  if(exit)delta.z=-delta.z
  if(t>.765&&exit)delta.z*=1-smooth(t,.765,.86)
  if(t>.765&&!exit){
    const end=landing(t,coach,1,breadth,scale)
    const local=landing(t,coach,1)
    end.x-=local.x*breadth
    end.z-=local.z*scale
    end.y=delta.y
    delta.lerp(end,smooth(t,.765,.86))
  }
  return out.makeTranslation(delta.x,delta.y,delta.z).premultiply(mount)
}

type Free=(x:number,z:number,w:Person)=>boolean
type ExitRoute=(id:number,door:Point,car:Motorist,w:Person)=>Step|undefined
export function invite(cars:readonly Motorist[],people:Person[],world:World,free:Free,dt:number,route:ExitRoute){
  for(const car of cars){
    const service=car.service
    if(!service||service.terminal||longBody(service)||service.atStop===undefined||service.entering!==undefined||
      service.door<.999||service.remaining<1.1||car.speed>.01)continue
    const along=opening(service.coach),side=stance(service.coach)
    const endX=car.x+car.u*along-car.v*side,endZ=car.z+car.v*along+car.u*side
    // The last rider in stands nearest the door. Keep the queue outside
    // until everyone from a previous stop has cleared the vestibule.
    if(!service.coach&&service.onboard?.length){
      const w=people.find(p=>p.seed===service.onboard!.at(-1)&&p.ride?.car===car)
      const ride=w?.ride
      if(w&&ride&&ride.stop!==service.atStop){
        ride.retry=(ride.retry??0)-dt
        if(ride.retry>0)continue
        ride.retry=.4
        if(!free(endX,endZ,w))continue
        const step=route(service.atStop,[endX,endZ],car,w)
        if(!step)continue
        service.entering=w.seed
        ride.endX=endX;ride.endZ=endZ
        ride.exit={step,turn:0,returning:false}
        ride.phase='climb'
        continue
      }
    }
    if((service.onboard?.length??0)>=(service.coach?1:2))continue
    // For the rear coach door allow the same walk as boardable() does for the player.
    let best=service.coach?6.35:5,chosen:Person|undefined
    for(const w of people){
      if(w.stop!==service.atStop||w.reaction||w.seated||w.ride||!w.waiting||w.waiting<1||shoeCheck(w))continue
      // The shuttle has a lower headliner and a horizontal rail at the
      // front of its vestibule. Only use it with adequate standing room.
      if(!service.coach&&w.scale>maxShuttleScale)continue
      const dx=endX-w.x,dz=endZ-w.z,d=Math.hypot(dx,dz)
      // A queue may be a few bays down the pavement. Extend the walk
      // along the kerb only, never the permitted span across traffic.
      const across=dx*car.v-dz*car.u
      if(d>=best||across<.08||across>3.85)continue
      let valid=true,last=w.y
      const steps=Math.ceil(d/.2)
      for(let i=1;i<=steps;i++){
        const x=w.x+dx*i/steps,z=w.z+dz*i/steps,h=world.ground(x,z)
        if(Math.abs(h-last)>.15||!free(x,z,w)){valid=false;break}
        last=h
      }
      if(valid){best=d;chosen=w}
    }
    if(!chosen)continue
    service.entering=chosen.seed
    chosen.ride={mount:new Matrix4(),car,phase:'approach',startX:chosen.x,startZ:chosen.z,endX,endZ,
      blocked:0,retreating:false,stop:service.atStop,look:chosen.look,waiting:chosen.waiting!,
      seconds:best/1.32+.39,t:0}
    chosen.waiting=undefined;chosen.stop=undefined;chosen.look=undefined
  }
}

function turn(w:Person,yaw:number,dt:number){
  const a=yaw-w.heading
  w.heading+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*11))
}

export function board(w:Person,world:World,dt:number,free:Free){
  const ride=w.ride!,c=ride.car,s=c.service!
  if(ride.phase==='approach'){
    const dx=ride.endX-ride.startX,dz=ride.endZ-ride.startZ
    const t=MathUtils.clamp(ride.t+(ride.retreating?-dt:dt)/ride.seconds,0,1)
    const ramp=.19/ride.seconds
    const fraction=(t<ramp?t*t/(2*ramp):t>1-ramp?1-ramp-(1-t)**2/(2*ramp):t-ramp/2)/(1-ramp)
    const x=ride.startX+dx*fraction,z=ride.startZ+dz*fraction
    if(!free(x,z,w)){
      w.speed=0;w.blend=Math.max(0,w.blend-dt*5)
      ride.blocked+=dt
      // The walker is still outside the vehicle. Release the door even
      // if another walker blocks the return to the original waiting spot.
      if(!ride.retreating&&ride.blocked>=1.25){
        ride.retreating=true;s.entering=undefined
      }
      return
    }
    ride.blocked=0
    const d=Math.hypot(x-w.x,z-w.z)
    w.x=x;w.z=z;w.y=world.ground(x,z)
    w.metres+=d;w.phase+=d/w.scale
    w.speed=d/dt;w.blend=Math.min(1,w.speed/1.06)
    ride.t=t
    if(ride.retreating){
      turn(w,Math.atan2(-dx,-dz),dt)
      if(!t){
        w.ride=undefined;w.stop=ride.stop;w.look=ride.look;w.waiting=ride.waiting
        w.speed=w.blend=0
      }
      return
    }
    turn(w,t>1-1.4*ramp?Math.atan2(c.v,-c.u):Math.atan2(dx,dz),dt)
    if(t<1)return
    ride.t=0;ride.phase='climb'
    w.speed=w.blend=w.rest=0
  }
  const exit=ride.exit
  if(exit){
    // A player may move into the doorway during the step. Retrace the
    // descent and release the driver instead of landing inside them.
    if(!free(ride.endX,ride.endZ,w))exit.returning=true
    if(exit.returning){
      if(ride.t<1)ride.t=Math.min(1,ride.t+dt/entryTime)
      else if(exit.turn>0)exit.turn=Math.max(0,exit.turn-dt/.55)
      else if(ride.aisle===undefined||ride.aisle===1){
        ride.exit=undefined;ride.phase='aboard'
        s.entering=undefined
      }
    }else if(!ride.aisle){
      if(exit.turn<1)exit.turn=Math.min(1,exit.turn+dt/.55)
      else ride.t=Math.max(0,ride.t-dt/entryTime)
      if(ride.t===0){
        s.onboard!.pop()
        s.entering=undefined
        s.remaining=Math.max(s.remaining,s.onboard!.length?4.5:2.6)
        Object.assign(w,exit.step)
        w.ride=undefined;w.waited=true
        w.x=ride.endX;w.z=ride.endZ;w.y=world.ground(w.x,w.z)
        w.heading=Math.atan2(-c.v,c.u);w.speed=w.blend=w.rest=0
        return
      }
    }
  }else if(ride.phase==='climb'){
    ride.t=Math.min(1,ride.t+dt/entryTime)
    // Ownership switches only once both feet are inside. The driver
    // can then shut the door and the rider follows the vehicle transform.
    if(ride.t===1){
      ride.phase='aboard'
      s.entering=undefined
      const riders=s.onboard??=[]
      riders.push(w.seed)
      if(!s.coach&&riders.length===1){
        // Clear the entrance and allow the next person to start even
        // when the first approach consumed the original dwell time.
        ride.aisle=0
        s.remaining=Math.max(s.remaining,1.45)
      }
    }
  }
  const {forward,up}=entryRoot(ride.t,s.coach)
  // The van faces +X. Take a short backward step between the first
  // pair of seats, keeping the second rider in the vestibule.
  let back=0
  if(ride.aisle!==undefined){
    const previous=ride.aisle
    if(!exit||exit.returning&&exit.turn===0)ride.aisle=Math.min(1,previous+dt/.95)
    else if(!exit.returning)ride.aisle=Math.max(0,previous-dt/.95)
    back=.89*smooth(ride.aisle,0,1)
    const moved=back-.89*smooth(previous,0,1)
    if(moved)w.phase=(w.phase+w.stride.length-moved/w.scale)%w.stride.length
    w.blend=!ride.aisle||ride.aisle===1?0:Math.min(1,Math.abs(moved)/dt)
  }
  const side=stance(s.coach)-forward-.08*back/.89,along=opening(s.coach)-back
  const yaw=exit?(Math.PI+entryTurn(1))*(1-smooth(exit.turn,0,1)):Math.PI+entryTurn(ride.t)
  const mount=ride.mount.makeRotationY(yaw).setPosition(along,up,side)
  mount.premultiply(vehiclePose(chassis,world,c))
  w.x=mount.elements[12];w.y=mount.elements[13];w.z=mount.elements[14]
  w.heading=Math.atan2(mount.elements[8],mount.elements[10])
}

const chassis=new Matrix4()

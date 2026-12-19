import * as T from 'three'
import {clamp} from './geography.ts'
import type {Player} from './motion.ts'

// On foot the camera is always at eye level and in a car it is always the
// chase boom, so every switch between them follows the player's state.
// Transit rides and fixed reference views also stay at eye level.
export const firstPerson=(p:Pick<Player,'drive'|'trip'>,fixed=false)=>fixed||!!p.trip||!p.drive

// Degrees added to the chase lens and the shake amplitude in metres.
export function nitroCamera(boost:number,pace:number){
  const b=clamp(boost,0,1)
  return {boost:b*9,shake:b*(.012+.018*clamp(pace,0,1.5))}
}

export function followCamera(camera:T.PerspectiveCamera){
  const anchor=new T.Vector3(),offset=new T.Vector3(),sample=new T.Vector3(),target=new T.Vector3()
  let heading=0,following=false,lastX=0,lastZ=0
  let reach=1,lastRear=false
  // The nitro kick is added to whatever lens is set and removed again,
  // so reference and photo lenses are never overwritten.
  // A teleport that sets a new lens drops the stale kick with it.
  let kick=0,time=0,applied=camera.fov
  const lens=(next:number)=>{
    if(camera.fov!==applied)kick=0
    if(Math.abs(next-kick)>=.01||!next&&kick){camera.fov+=next-kick;kick=next;camera.updateProjectionMatrix()}
    applied=camera.fov
  }
  return (p:Player,fixed:boolean,dt=1/60)=>{
    const framed=firstPerson(p,fixed)
    const pace=Math.min(1,Math.abs(p.speed)/32)
    // Smooth the chassis heading only. Mouse look, rear view, and
    // teleports stay immediate and the wall test runs on the final ray.
    const reset=!following||framed||Math.hypot(p.x-lastX,p.z-lastZ)>6
    if(reset)heading=p.yaw
    else{
      const drift=p.speed>3?Math.atan2(p.side,p.speed)*.46:0
      const angle=p.yaw+drift-heading
      heading+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*7.5))
    }
    following=!framed;lastX=p.x;lastZ=p.z
    const yaw=heading+(p.drive&&p.rear?Math.PI:p.view),forwardX=Math.sin(yaw),forwardZ=-Math.cos(yaw)
    if(framed){
      lens(0)
      camera.position.set(p.x,p.y+1.64,p.z)
      camera.rotation.set(p.pitch,-yaw,0,'YXZ')
      return true
    }

    const {boost,shake}=nitroCamera(p.tank.boost,pace)
    time+=dt
    lens(boost)
    const length=6.2+pace*1.38+p.tank.boost*.85
    const elevation=clamp(.265-p.pitch*.68,.12,1.12)
    anchor.set(p.x,p.y+1.05,p.z)
    offset.set(-forwardX*length*Math.cos(elevation),length*Math.sin(elevation),-forwardZ*length*Math.cos(elevation))

    // Shorten the boom at the first wall or rise so it cannot cross into a
    // courtyard facade or wind up below the road when following downhill.
    let clear=0
    const steps=Math.ceil(length/.23)
    for(let step=1;step<=steps;step++){
      sample.copy(anchor).addScaledVector(offset,step/steps)
      if(p.world.wall(sample.x,sample.z,.18,sample.y)||sample.y<p.world.ground(sample.x,sample.z,p.y,p.drive)+.24)break
      clear=step/steps
    }

    // Retract immediately for safety. Ease only the return after an obstruction,
    // capped at 18 m/s. A fraction keeps speed-based distance and mouse aim live.
    if(!reset&&lastRear===p.rear&&clear>reach){
      clear=Math.min(reach+18*dt/length,T.MathUtils.damp(reach,clear,12,dt))
    }
    reach=clear;lastRear=p.rear
    camera.position.copy(anchor).addScaledVector(offset,clear)
    const lookAhead=2.65+pace*2.4
    target.set(anchor.x+forwardX*lookAhead,anchor.y+clamp(p.pitch,-1,1)*2.2,anchor.z+forwardZ*lookAhead)
    camera.lookAt(target)
    if(shake){
      camera.position.x+=Math.sin(time*37.1)*shake;camera.position.y+=Math.sin(time*43.7+1.3)*shake*.6
      camera.position.z+=Math.sin(time*31.3+2.1)*shake
    }
    return length*clear<2.15
  }
}

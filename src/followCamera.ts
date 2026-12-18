import {headroom} from './underpass.ts'
import * as T from 'three'
import {clamp} from './geography.ts'
import type {Player} from './motion.ts'

export function followCamera(camera:T.PerspectiveCamera){
  const anchor=new T.Vector3(),offset=new T.Vector3(),sample=new T.Vector3(),target=new T.Vector3()
  let heading=0,following=false,lastX=0,lastZ=0
  let reach=1,lastRear=false
  return (p:Player,framed:boolean,dt=1/60)=>{
    const pace=p.drive?Math.min(1,Math.abs(p.speed)/32):0
    // Smooth the chassis heading only. Mouse look, rear view, and
    // teleports stay immediate and the wall test runs on the final ray.
    const reset=!following||!p.drive||framed||Math.hypot(p.x-lastX,p.z-lastZ)>6
    if(reset)heading=p.yaw
    else{
      const drift=p.speed>3?Math.atan2(p.side,p.speed)*.46:0
      const angle=p.yaw+drift-heading
      heading+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*7.5))
    }
    following=p.drive&&!framed;lastX=p.x;lastZ=p.z
    const yaw=heading+(p.drive&&p.rear?Math.PI:p.view),forwardX=Math.sin(yaw),forwardZ=-Math.cos(yaw)
    if(framed){
      camera.position.set(p.x,p.y+1.64,p.z)
      camera.rotation.set(p.pitch,-yaw,0,'YXZ')
      return true
    }

    const length=p.drive?6.2+pace*1.38:p.passage?2.75:3.45
    const elevation=clamp((p.drive?.265:.36)-p.pitch*.68,.12,1.12)
    const shoulder=p.drive?0:p.passage?.52:.36
    anchor.set(p.x,p.y+(p.drive?1.05:1.40),p.z)
    offset.set(-forwardX*length*Math.cos(elevation)-forwardZ*shoulder,
      length*Math.sin(elevation),-forwardZ*length*Math.cos(elevation)+forwardX*shoulder)

    // Shorten the boom at the first wall or rise so it cannot cross into a
    // courtyard facade or wind up below the road when following downhill.
    let clear=0
    const steps=Math.ceil(length/.23)
    for(let step=1;step<=steps;step++){
      sample.copy(anchor).addScaledVector(offset,step/steps)
      const stair=p.passage?.sample(sample.x,sample.z,.16)
      if(stair){
        if(sample.y<stair.y+.29||stair.covered&&sample.y>p.passage!.floor+headroom-.29)break
      }else if(p.passage&&!p.passage.exit(sample.x,sample.z))break
      else if(p.world.wall(sample.x,sample.z,.18,sample.y)||sample.y<p.world.ground(sample.x,sample.z,p.y)+.24)break
      clear=step/steps
    }

    // Retract immediately for safety. Ease only the return after an obstruction,
    // capped at 18 m/s. A fraction keeps speed-based distance and mouse aim live.
    if(!reset&&lastRear===p.rear&&clear>reach){
      clear=Math.min(reach+18*dt/length,T.MathUtils.damp(reach,clear,12,dt))
    }
    reach=clear;lastRear=p.rear
    camera.position.copy(anchor).addScaledVector(offset,clear)
    const lookAhead=p.drive?2.65+pace*2.4:1.28
    target.set(anchor.x+forwardX*lookAhead,anchor.y+clamp(p.pitch,-1,1)*(p.drive?2.2:1.45)-(p.drive?0:.23),anchor.z+forwardZ*lookAhead)
    camera.lookAt(target)
    return length*clear<(p.drive?2.15:.84)
  }
}

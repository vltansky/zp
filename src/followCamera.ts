import {cushion} from './cafeTable.ts'
import * as T from 'three'
import {clamp} from './geography.ts'
import type {Player} from './motion.ts'
import {seatedEye} from './cafeDrink.ts'
import {impacts,type Impact} from './impact.ts'

// On foot the camera is always at eye level and in a car it is always the
// chase boom, so every switch between them follows the player's state.
// Transit rides and fixed reference views also stay at eye level.
export const firstPerson=(p:Pick<Player,'drive'|'trip'>,fixed=false)=>fixed||!!p.trip||!p.drive

// Degrees added to the chase lens and the shake amplitude in metres.
export function nitroCamera(boost:number,pace:number){
  const b=clamp(boost,0,1)
  return {boost:b*9,shake:b*(.012+.018*clamp(pace,0,1.5))}
}

// Hits add up to at most one and drain within about half a second. The
// shake is the square, so a nudge is barely seen and a crash is not.
export function crashTrauma(){
  let trauma=0
  return (strength:number,dt:number,clear=false)=>{
    trauma=clear?0:Math.max(0,trauma-Math.max(0,dt)*1.7)
    if(strength>0&&!clear)trauma=Math.min(1,trauma+.24+strength*.034)
    return trauma*trauma
  }
}
// Rattles the camera along the line of the hit, up to 12 cm and 1.3°.
export function jolt(camera:T.Camera,shake:number,time:number,hit:Pick<Impact,'x'|'z'>){
  const knock=Math.sin(time*39.7)*.07*shake
  camera.position.x+=hit.x*knock+Math.sin(time*33.1+.6)*.03*shake
  camera.position.z+=hit.z*knock+Math.sin(time*29.3+2.4)*.03*shake
  camera.position.y+=Math.sin(time*46.3+1.1)*.05*shake
  camera.rotateZ(Math.sin(time*27.7+.4)*.022*shake)
}

// Eye height change and roll of the walking camera. A step lifts and
// drops the head once, the sway from foot to foot takes two steps. Peak
// values stay near the low end of measured gait (about 2-4 cm), since a
// screen bob that matches the body fully reads as exaggerated.
export function headBob(phase:number,amount:number,running:boolean){
  const a=clamp(amount,0,1)
  const lift=(running?.034:.019)*a,roll=(running?.0042:.0026)*a
  return {y:-lift*(1-Math.cos(phase*Math.PI*2))/2,roll:roll*Math.sin(phase*Math.PI)}
}

// Walking pace measured from resolved travel, not keys, so a wall stops the bob.
// The amount eases in and out, which gives the settle after a stop.
export function gait(){
  let phase=0,amount=0,running=false
  return (metres:number,dt:number)=>{
    if(dt<=0)return headBob(phase,amount,running)
    // A teleport or a stair snap is not a step.
    const pace=metres<1.5?metres/dt:0
    running=pace>2.65
    phase=(phase+(pace>.15?metres/(running?.82:.71):0))%2
    const want=clamp(pace/1.35,0,1)
    amount+=(want-amount)*(1-Math.exp(-dt*(want>amount?5:3.2)))
    return headBob(phase,amount,running)
  }
}

// Knees absorbing a landing: the eye sinks with the touchdown speed and
// springs back in about a quarter second. Capped so a long drop reads as a
// thud, not a crouch. Returns the eye offset in metres (zero or negative).
export function landingDip(){
  let y=0,v=0
  return (impact:number,dt:number)=>{
    if(impact>0)v=Math.min(v,-Math.min(impact,7)*.45)
    if(dt>0){
      // Critically damped spring towards the resting eye height.
      const k=160,c=2*Math.sqrt(k)
      v+=(-k*y-c*v)*dt;y+=v*dt
      if(Math.abs(y)<1e-4&&Math.abs(v)<1e-3)y=v=0
    }
    return Math.min(0,y)
  }
}

// The road and sound systems count the same seams. The boom takes one
// damped kick per crossing and follows longer undulations by metres driven.
// No wheel contact, handling state or collision height is changed here.
function roadRide(){
  let last=0,joints=0,heave=0,age=0,impulse=0
  return (road:Player['roadContact']|undefined,dt:number,reset:boolean)=>{
    if(!road||reset){
      last=road?.distance??0;joints=road?.joints??0
      heave=age=impulse=0
      return 0
    }
    if(dt>0){
      const d=road.distance,pace=clamp((d-last)/(dt*9),0,1)
      last=d
      const s=road.surface
      const amplitude=s==='gravel'||s==='earth'||s==='sand'||s==='grass'?.041:
        s==='compacted'||s==='pavers'||s==='plates'||s==='metal'?.023:.005
      const uneven=.65*Math.sin(d*1.53)+.35*Math.sin(d*2.68+.8)
      heave+=(amplitude*pace*uneven-heave)*(1-Math.exp(-dt*17))
      if(road.joints>joints){
        impulse=.060*pace*road.kick
        age=0
      }
      joints=road.joints
      age+=dt
    }
    return heave+(age<.6?impulse*Math.exp(-10*age)*Math.sin(22*age):0)
  }
}

export function followCamera(camera:T.PerspectiveCamera,still=false){
  const bob=gait(),dip=landingDip(),ride=roadRide(),hits=impacts(),trauma=crashTrauma()
  let struck={x:0,z:0}
  let strolling=false,sitting=0
  const anchor=new T.Vector3(),offset=new T.Vector3(),sample=new T.Vector3(),target=new T.Vector3()
  let heading=0,following=false,lastX=0,lastZ=0
  let reach=1,lastRear=false,lookTurn=0,speedLens=0
  // The speed and nitro kick is added to whatever lens is set and removed again,
  // so reference and photo lenses are never overwritten.
  // A teleport that sets a new lens drops the stale kick with it.
  let kick=0,time=0,applied=camera.fov
  const lens=(next:number)=>{
    if(camera.fov!==applied)kick=0
    if(Math.abs(next-kick)>=.01||!next&&kick){camera.fov+=next-kick;kick=next;camera.updateProjectionMatrix()}
    applied=camera.fov
  }
  // A minibus is a metre taller than a car and longer behind the wheel.
  return (p:Player,fixed:boolean,dt=1/60,minibus=false)=>{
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
    const moved=Math.hypot(p.x-lastX,p.z-lastZ)
    const hit=hits(p.impact)
    if(hit)struck=hit
    const crash=trauma(hit?.strength??0,dt,still||reset)
    following=!framed;lastX=p.x;lastZ=p.z
    if(!framed)strolling=false
    const yaw=heading+(p.drive&&p.rear?Math.PI:p.view),forwardX=Math.sin(yaw),forwardZ=-Math.cos(yaw)
    if(framed){
      lens(0)
      // Reference views, rides and stairs keep a steady eye. On foot the
      // bob follows the distance actually covered since the last frame.
      // Getting out of a car or landing from a jump moves the player
      // in one frame; only travel between two walking frames is a step.
      const walking=!fixed&&!still&&!p.trip&&!p.drive&&p.vertical===0
      const {y,roll}=bob(walking&&strolling?moved:0,dt)
      strolling=walking
      const sink=dip(fixed||still||p.trip||p.seat?0:p.landed,dt);p.landed=0
      sitting=clamp(sitting+(p.seat?dt:-dt)/.28,0,1)
      const stand=p.y+1.64+(walking?y:0)+sink,sit=(p.seat?.y??p.y+cushion)+seatedEye
      const deck=fixed||still||p.drive||p.trip?undefined:p.tremor
      camera.position.set(p.x,stand+(sit-stand)*sitting*sitting*(3-2*sitting)+(deck?.y??0),p.z)
      camera.rotation.set(p.pitch+(deck?.pitch??0),-yaw,(walking?roll:0)+(deck?.roll??0),'YXZ')
      return true
    }

    const {boost,shake}=nitroCamera(p.tank.boost,pace)
    time+=dt
    // Widen on long straights, retaining headroom for a distinct nitro
    // kick. Use the same lens offset accounting when entering photo mode.
    const chase=!still&&!minibus&&!p.rear
    const fast=clamp((p.speed-8)/27,0,1)
    const field=chase?5*fast*fast*(3-2*fast):0
    speedLens=reset||!chase?field:T.MathUtils.damp(speedLens,field,5,dt)
    lens(still?0:speedLens+boost*(1-speedLens/12))
    // Look through the turn while the boom trails the chassis. Fade out
    // on manual look and in a slide, when the front wheels can point back.
    const preview=clamp(p.speed*Math.tan(p.steer)/p.wheelbase,-1.2,1.2)
    const look=preview*clamp((p.speed-4)/9,0,1)*(1-p.slip)*clamp(1-Math.abs(p.view)*2,0,1)
    lookTurn=reset||!chase?0:T.MathUtils.damp(lookTurn,look,8,dt)
    const boom=(minibus?9.2:6.2)+pace*1.38+p.tank.boost*.85
    const elevation=clamp(.265-p.pitch*.68,.12,1.12)
    anchor.set(p.x,p.y+(minibus?1.9:1.05),p.z)
    offset.set(-forwardX*boom*Math.cos(elevation),boom*Math.sin(elevation),-forwardZ*boom*Math.cos(elevation))
    // Handling already smooths load transfer. Keep the lag along the car
    // axes even while looking sideways, then test the displaced boom.
    const suspension=p.roadContact.suspension
    const dive=still?0:clamp(p.dive+suspension.pitch,-.048,.03)
    const lean=still?0:clamp(p.lean+suspension.roll,-.048,.048)
    const u=Math.sin(p.yaw),v=Math.cos(p.yaw)
    offset.x-=dive*5*u+lean*3*v
    offset.z+=dive*5*v-lean*3*u
    offset.y+=dive*1.45+(still?0:suspension.height+ride(p.roadContact,dt,reset))
    const length=offset.length()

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
    const across=lookTurn*clear*.92
    target.x-=forwardZ*across
    target.z+=forwardX*across
    camera.lookAt(target)
    if(lean)camera.rotateZ(lean*.26*clear*Math.cos(yaw-p.yaw))
    if(shake&&!still){
      camera.position.x+=Math.sin(time*37.1)*shake;camera.position.y+=Math.sin(time*43.7+1.3)*shake*.6
      camera.position.z+=Math.sin(time*31.3+2.1)*shake
    }
    if(crash)jolt(camera,crash,time,struck)
    return length*clear<2.15
  }
}

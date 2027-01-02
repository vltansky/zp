import {inCabin} from './cabinMode.ts'
export {inCabin,cabin} from './cabinMode.ts'
import {engineMix} from './engineMix.ts'
import * as T from 'three'
import type {Player} from './motion.ts'
import {carSeats,playerGlass} from './driverSeat.ts'
import type {Atmosphere} from './light.ts'
import {buildDash,gutted,cockpits,dashParts,paneTint,type Dash} from './cabinDash.ts'
import {armAngle,windscreen,wiperBeat} from './cabinGlass.ts'
import {nightPower} from './lampGlow.ts'
import {damp,rainfall} from './wetness.ts'
import {crashTrauma,jolt} from './followCamera.ts'
import type {Arms} from './cabinHands.ts'
import {impacts} from './impact.ts'
import {rushAt} from './speedView.ts'
import {coatOf,hexOf} from './carCoat.ts'
import {guestCabins,type Guest} from './cabinGuest.ts'

// The view from the driver's seat. The car bodies already have inner faces
// and transparent glass, so this adds what a chase camera never needed: a
// furnished cabin, water on the windscreen and working wipers. Each model's set is
// built the first time it is asked for and then kept.
type Fit={steel?:ReturnType<typeof paintedSteel>;children?:number;cut:{mesh:T.Mesh;outside:T.BufferGeometry;inside:T.BufferGeometry}[];parts?:ReturnType<typeof dashParts>;dash?:Dash;panes:ReturnType<typeof playerGlass>;screen:ReturnType<typeof windscreen>;hidden:T.Object3D[]}
const lens=71
// Drivers hold their head up against body roll. The cabin leans around a view
// that keeps most of its horizon, on top of the slope of the road itself.
const upright=.8,ahead=new T.Vector3(0,0,1),level=new T.Quaternion()
export function driverHead(out:T.Quaternion,body:T.Quaternion,roll:number,look:T.Quaternion){
  return out.copy(body).multiply(level.setFromAxisAngle(ahead,-roll*upright)).multiply(look)
}
// Two old cars show bare body paint on the dash and the sills. It follows the
// colour the player chose. The cabin is one mesh, so find it by its colour.
function paintedSteel(cabin:T.Object3D,stock?:number){
  const colour=(cabin.getObjectByName('Cabin') as T.Mesh|undefined)?.geometry.attributes.color
  if(stock===undefined||!colour)return
  const list=colour.array as Uint16Array,rgb=new T.Color(),at:number[]=[]
  const ink=(hex:number)=>rgb.setHex(hex).toArray().map(v=>Math.trunc(v*65535))
  const [r,g,b]=ink(stock)
  for(let i=0;i<list.length;i+=4)if(list[i]===r&&list[i+1]===g&&list[i+2]===b)at.push(i)
  let shown=stock
  return (hex=stock)=>{
    if(hex===shown)return
    shown=hex
    const next=ink(hex)
    for(const i of at)list.set(next,i)
    colour.needsUpdate=true
  }
}
export function cabinView(choices:readonly T.Group[],street:Parameters<typeof dashParts>[0],still=false,renderer?:T.WebGLRenderer,guests=guestCabins()){
  const hits=impacts(),trauma=crashTrauma()
  let struck={x:0,z:0},driver:Arms|undefined
  const fits:(Fit|undefined)[]=[]
  let travel=0
  let shown:Fit|undefined,phase=0,glassWater=0,rpm=0,sway=0,swayPace=0,lastSpeed=0,applied=0
  const eye=new T.Vector3(),turn=new T.Euler(0,0,0,'YXZ'),look=new T.Quaternion(),lamp=new T.Vector3()
  function fit(model:number,dash:boolean,guest?:Guest){
    const c=guest?.cockpit??cockpits[model],body=guest?.body??choices[model]
    const set:Fit=fits[guest?.key??model]??={screen:windscreen(c),hidden:[],panes:[],cut:[]}
    if(!set.screen.frame.parent)body.add(set.screen.frame)
    if(dash&&!set.parts){
      set.parts=dashParts(street,c)
      let lining:T.BufferGeometry|undefined
      if(c.gut)choices[model].updateMatrixWorld(true)
      if(c.gut)choices[model].traverse(o=>{
        if(!(o instanceof T.Mesh&&o.material.name===c.gut)||o.parent instanceof T.Group&&o.parent!==choices[model])return
        const cut=gutted(o.geometry,c.gut==='CarBody'?choices[model].matrixWorld.clone().invert().multiply(o.matrixWorld):undefined)
        if(!cut)return
        set.cut.push({mesh:o,outside:o.geometry,inside:cut.inside})
        lining=cut.lining
      })
      set.dash=buildDash(c,set.parts,lining)
      body.add(set.dash.group)
      set.steel=paintedSteel(set.dash.group,c.steel)
      set.panes=playerGlass(guest?.car??choices[model])
    }
    // fitDriver can add the figure and simple interior after the first ride.
    if(set.dash&&set.children!==body.children.length){
      set.children=body.children.length
      set.hidden.length=0
      body.traverse(o=>{
        if(o.name==='Seated driver'||o.name==='Plain dash'||o.name==='Plain seats'||o instanceof T.Mesh&&c.spare?.includes(o.material.name))set.hidden.push(o)
      })
    }
    return set
  }
  const seat=(set:Fit|undefined,inside:boolean,occupied=true)=>{
    if(!set)return
    for(const {mesh,outside,inside:cut} of set.cut)mesh.geometry=inside?cut:outside
    if(set.dash)set.dash.group.visible=inside
    set.screen.glass.visible=inside
    for(const o of set.hidden)o.visible=!inside&&(occupied||o.name!=='Seated driver')
    // The tint that hides the cabin from the street would dim it from within.
    for(const mesh of set.panes)mesh.material.opacity=inside?.03:paneTint
  }
  // Call after the garage has posed the car and before the sky follows the
  // camera: an eye taken from last frame's pose would swim inside the cabin.
  const frame=(p:Player,camera:T.PerspectiveCamera,sky:Atmosphere,dt:number,time:number,inside:boolean,lockCamera=false,place=0)=>{
    const rain=p.roadContact.rain
    rain.sweep=0
    // Glass wets within seconds and clears soon after the last drop.
    glassWater=sky.steady?damp.value:Math.max(0,Math.min(1,glassWater+dt*(rainfall.value>.05?rainfall.value/4:-1/14)))
    const hit=hits(p.impact)
    if(hit)struck=hit
    // The head is strapped in, so it moves less than the chase camera.
    const crash=trauma(hit?.strength??0,dt,still||!inside)*.4
    const guest=guests.find(p)
    // From the street a guest is drawn with the traffic, where no wiper reaches.
    const wiping=glassWater>.12&&p.drive&&(inside||!guest)
    if(!inside&&applied){
      // A jump may have set its own lens already.
      if(!lockCamera&&camera.fov===applied){camera.fov=62;camera.updateProjectionMatrix()}
      applied=0
    }
    if(!inside)guests.leave(p.drive)
    if(!inside&&!wiping){
      if(shown){seat(shown,false,p.drive);shown.screen.frame.visible=false;shown=undefined}
      return
    }
    // A requested model may still be loading. Use the mounted body.
    const model=choices[p.model].parent?p.model:choices.findIndex(body=>body.parent)
    if(model<0)return
    const set=fit(model,inside,guest)
    if(shown&&shown!==set){seat(shown,false);shown.screen.frame.visible=false}
    // After the last car has its parts back, or they would stay hidden.
    if(guest)guests.sit(guest,choices[model],p,place)
    else guests.leave()
    shown=set
    set.screen.frame.visible=true
    seat(set,inside)
    if(inside)set.steel?.(hexOf(coatOf(p)))
    if(inside&&place)for(const o of set.hidden)if(o.name==='Seated driver')o.visible=true
    const {uniforms,arms}=set.screen,storm=sky.weather==='Storm'
    const {stroke,cycle}=wiperBeat(storm)
    const previousAngle=armAngle(phase,stroke)
    // Finish the stroke before parking, never stop halfway up the glass.
    if(wiping||phase>0&&phase<stroke){
      phase+=dt
      if(phase>=cycle)phase=wiping?phase%cycle:0
    }else phase=0
    const angle=armAngle(phase,stroke)
    for(const arm of arms)arm.rotation.z=angle
    if(!inside)return
    // Signed speed follows the actual arms, including the last return to park.
    if(dt>0&&p.drive)rain.sweep=Math.max(-1,Math.min(1,(angle-previousAngle)/(dt*5.7)))
    const c=guest?.cockpit??cockpits[model],body=choices[model]
    if(!lockCamera){
      body.updateMatrixWorld()
      // A passenger looks from their own seat, past the driver.
      const [side,back]=place?carSeats[place-1]??carSeats[0]:[0,0]
      camera.position.copy(eye.set(c.eye[0]+side,c.eye[1],c.eye[2]+back)).applyMatrix4(body.matrixWorld)
      // Turn the head within the car, so slopes and body roll tilt the view.
      turn.set(p.pitch*.9-.138,-p.view,0)
      driverHead(camera.quaternion,body.quaternion,p.lean+p.roadContact.suspension.roll,look.setFromEuler(turn))
      // Straight to the eye: speed and boost are both smoothed by the physics.
      const wanted=lens+(still?0:8*rushAt(p.speed))+p.tank.boost*5
      if(camera.fov!==wanted){camera.fov=wanted;camera.updateProjectionMatrix()}
      applied=wanted
      if(crash)jolt(camera,crash,time,struck)
    }

    const airflow=still||sky.reduced?0:Math.min(1,Math.max(0,(p.speed-4)/24))
    if(glassWater>.01)travel+=airflow*airflow*.11*dt
    else travel=0
    uniforms.airflow.value=airflow;uniforms.travel.value=travel
    uniforms.clock.value=time%4096;uniforms.phase.value=phase
    uniforms.beat.value.set(stroke,cycle)
    uniforms.wet.value=glassWater;uniforms.heavy.value=storm?1:0
    set.screen.glass.visible=glassWater>.01
    const haze=(sky.scene.fog as T.FogExp2).color
    uniforms.bright.value.copy(haze).multiplyScalar(.18+.92*sky.light+sky.lightning.flash)
    uniforms.dark.value.copy(haze).multiplyScalar(.09+.12*sky.light)
    uniforms.body.value=.42+.5*sky.light
    // Street lamps and signs sparkle in the drops at night.
    let near=0
    for(const light of sky.lights)near+=light.intensity/88/(1+lamp.copy(light.position).distanceToSquared(camera.position)*.004)
    uniforms.lamp.value.setRGB(1.5,.82,.3).multiplyScalar(Math.min(1.4,near))

    if(!set.dash)return
    if(driver)set.dash.seat(driver)
    set.dash.hold(!place)
    const {turn:wheel,swing}=set.dash
    set.parts!.night(nightPower.value)
    wheel.rotation.z=-p.steer*5.2
    set.dash.light(body,sky.dir,dt)
    if(renderer)set.dash.shadow.draw(renderer)
    // Match the gearing and shift drop of the audible engine, even on mute.
    const revs=engineMix({speed:p.speed,gear:p.gear,throttle:0,shifting:p.shiftTime>0,downshift:p.downshift,skid:0,drive:true,audible:false}).rpm/1000
    rpm+=(revs-rpm)*(1-Math.exp(-dt*6))
    set.dash.read(Math.abs(p.speed)*3.6,rpm)
    set.dash.live.frame(sky.hour,!!p.handbrake,nightPower.value)
    // Rolling backwards is reverse, past the fifth.
    set.dash.shift(p.speed<-.5?6:p.gear,p.steer,dt)
    // A damped pendulum driven by braking and the bends.
    const push=dt>0?Math.max(-6,Math.min(6,(p.speed-lastSpeed)/dt)):0
    lastSpeed=p.speed
    swayPace+=(-46*sway-1.7*swayPace+p.steer*p.speed*1.1)*Math.min(dt,.05);sway+=swayPace*Math.min(dt,.05)
    swing.rotation.z=Math.max(-.6,Math.min(.6,sway))
    swing.rotation.x+=(push*.045-swing.rotation.x)*(1-Math.exp(-dt*5))
  }
  // The figure on foot lends its arms once it has loaded.
  return Object.assign(frame,{hands(figure:Arms){driver=figure}})
}

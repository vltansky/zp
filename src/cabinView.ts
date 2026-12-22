import * as T from 'three'
import type {Player} from './motion.ts'
import type {Atmosphere} from './light.ts'
import {buildDash,cockpits,dashParts,dialAngle,paneTint,type Dash} from './cabinDash.ts'
import {armAngle,windscreen,wiperBeat} from './cabinGlass.ts'
import {nightPower} from './lampGlow.ts'
import {damp,rainfall} from './wetness.ts'

// The view from the driver's seat. The car bodies already have inner faces
// and transparent glass, so this adds what a chase camera never needed: a real
// dashboard, water on the windscreen and working wipers. Each model's set is
// built the first time it is asked for and then kept.
export const cabin={on:false}
// Looking back, photos and fixed reference frames keep the outside camera.
export const inCabin=(p:Pick<Player,'drive'|'rear'>,still:boolean)=>cabin.on&&p.drive&&!p.rear&&!still

type Fit={inside?:true;dash?:Dash;panes:T.Material[];screen:ReturnType<typeof windscreen>;hidden:T.Object3D[]}
const lens=64
export function cabinView(choices:readonly T.Group[]){
  const fits:(Fit|undefined)[]=[]
  let parts:ReturnType<typeof dashParts>|undefined
  let shown:Fit|undefined,phase=0,glassWater=0,rpm=0,sway=0,swayPace=0,lastSpeed=0,applied=0
  const eye=new T.Vector3(),turn=new T.Euler(0,0,0,'YXZ'),look=new T.Quaternion(),lamp=new T.Vector3()
  function fit(model:number,dash:boolean){
    const c=cockpits[model]
    const set:Fit=fits[model]??={screen:windscreen(c),hidden:[],panes:[]}
    if(!set.screen.frame.parent)choices[model].add(set.screen.frame)
    if(dash&&!set.inside){
      set.inside=true
      if(!c.fitted){
        parts??=dashParts()
        set.dash=buildDash(c,parts)
        choices[model].add(set.dash.group)
      }
      choices[model].traverse(o=>{
        if(o.name==='Seated driver'||o.name==='Plain dash'||c.fitted&&o.name==='Plain seats')set.hidden.push(o)
        if(o instanceof T.Mesh&&o.renderOrder===1&&o.material.opacity<1)set.panes.push(o.material)
      })
    }
    return set
  }
  const seat=(set:Fit|undefined,inside:boolean)=>{
    if(!set)return
    if(set.dash)set.dash.group.visible=inside
    set.screen.glass.visible=inside
    for(const o of set.hidden)o.visible=!inside
    // The tint that hides the cabin from the street would dim it from within.
    for(const m of set.panes)m.opacity=inside?.1:paneTint
  }
  // Call after the garage has posed the car and before the sky follows the
  // camera: an eye taken from last frame's pose would swim inside the cabin.
  return (p:Player,camera:T.PerspectiveCamera,sky:Atmosphere,dt:number,time:number,inside:boolean)=>{
    // Glass wets within seconds and clears soon after the last drop.
    glassWater=sky.steady?damp.value:Math.max(0,Math.min(1,glassWater+dt*(rainfall.value>.05?rainfall.value/4:-1/14)))
    const wiping=glassWater>.12&&p.drive
    if(!inside&&applied){
      // A jump may have set its own lens already.
      if(camera.fov===applied){camera.fov=62;camera.updateProjectionMatrix()}
      applied=0
    }
    if(!inside&&!wiping){
      if(shown){seat(shown,false);shown.screen.frame.visible=false;shown=undefined}
      return
    }
    const set=fit(p.model,inside)
    if(shown&&shown!==set){seat(shown,false);shown.screen.frame.visible=false}
    shown=set
    set.screen.frame.visible=true
    seat(set,inside)
    const {uniforms,arms}=set.screen,storm=sky.weather==='Storm'
    const {stroke,cycle}=wiperBeat(storm)
    // Finish the stroke before parking, never stop halfway up the glass.
    if(wiping||phase>0&&phase<stroke){
      phase+=dt
      if(phase>=cycle)phase=wiping?phase%cycle:0
    }else phase=0
    const angle=armAngle(phase,stroke)
    for(const arm of arms)arm.rotation.z=angle
    if(!inside)return
    const c=cockpits[p.model],body=choices[p.model]
    body.updateMatrixWorld()
    camera.position.copy(eye.set(...c.eye)).applyMatrix4(body.matrixWorld)
    // Turn the head within the car, so slopes and body roll tilt the view.
    turn.set(p.pitch*.9-.035,-p.view,0)
    camera.quaternion.copy(body.quaternion).multiply(look.setFromEuler(turn))
    const wanted=lens+p.tank.boost*5
    if(camera.fov!==wanted){camera.fov=wanted;camera.updateProjectionMatrix()}
    applied=wanted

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
    const {needles,turn:wheel,swing}=set.dash
    parts!.night(nightPower.value)
    wheel.rotation.z=-p.steer*5.2
    needles[0].rotation.z=-dialAngle(Math.abs(p.speed)*3.6/160)
    // There is no engine model to read, so revs rise within each gear.
    const kmh=Math.abs(p.speed)*3.6,gear=[0,22,45,72,105,170].findIndex(top=>kmh<=top)
    const span=[[0,0],[0,22],[22,45],[45,72],[72,105],[105,170]][Math.max(0,gear)]
    const revs=kmh<1?.85:1.5+2.6*(kmh-span[0])/Math.max(1,span[1]-span[0])
    rpm+=(revs-rpm)*(1-Math.exp(-dt*6))
    needles[1].rotation.z=-dialAngle(rpm/8)
    // A damped pendulum driven by braking and the bends.
    const push=dt>0?Math.max(-6,Math.min(6,(p.speed-lastSpeed)/dt)):0
    lastSpeed=p.speed
    swayPace+=(-46*sway-1.7*swayPace+p.steer*p.speed*1.1)*Math.min(dt,.05);sway+=swayPace*Math.min(dt,.05)
    swing.rotation.z=Math.max(-.6,Math.min(.6,sway))
    swing.rotation.x+=(push*.045-swing.rotation.x)*(1-Math.exp(-dt*5))
  }
}

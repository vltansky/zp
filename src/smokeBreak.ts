import * as T from 'three'
import type {Controls} from './control.ts'
import type {World} from './geography.ts'
import type {smoker} from './cigarette.ts'
import {sound} from './radio.ts'
import {smokeSound} from './smokeSound.ts'
import {noSmoking,smoking} from './smoking.ts'
import type {walker} from './walker.ts'

// Joins the buttons, the timing and the picture. The hand, the lighter and
// the smoke load with the first cigarette, so a start costs nothing.
export function smokeBreak(ui:Controls,scene:T.Scene,world:World,cam:T.PerspectiveCamera,compile:(group:T.Object3D)=>Promise<unknown>){
  const state=smoking(cue=>smokeSound(cue,ui.audio,sound.muted)),group=new T.Group(),carry={x:0,z:0}
  let view:ReturnType<typeof smoker>|undefined,asked=false,ready=false
  scene.add(group)
  ui.smoke=state
  return {
    group,state,
    get view(){return view},
    restore(){view?.restore()},
    frame(person:Awaited<ReturnType<typeof walker>>|undefined,dt:number,hidden:boolean,dx:number,dz:number){
      if(state.stage==='out'&&!ready)return
      if(ui.operator||noSmoking(ui.player))state.stop()
      if(!asked&&person){
        asked=true
        void import('./cigarette.ts').then(async({smoker})=>{
          const made=smoker(person.body,person.arms,(x,z,y)=>world.ground(x,z,y))
          // Build the shaders first. The first cigarette must not hold the frame.
          await compile(made.group).catch(()=>{})
          group.add(made.group);view=made;ready=true
        }).catch(error=>{console.error('cigarette',error);asked=false;state.stop()})
      }
      // Wait for the hand before the clock of the gesture starts.
      if(!view)return
      if(dt>0){
        const jump=Math.hypot(dx,dz)>1.5
        if(jump)view.clear()
        carry.x=jump?0:dx/dt;carry.z=jump?0:dz/dt
      }
      state.frame(dt)
      view.frame(state,cam,dt,hidden,carry)
    }
  }
}

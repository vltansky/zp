import * as T from 'three'
import type {Controls} from './control.ts'
import type {World} from './geography.ts'
import {smoker} from './cigarette.ts'
import {sound} from './radio.ts'
import {smokeSound} from './smokeSound.ts'
import {noSmoking,smoking} from './smoking.ts'
import type {walker} from './walker.ts'

// Joins the buttons, the timing and the picture. The hand, the lighter and
// the smoke are built only on first use. The renderer already defers unlinked shaders.
export function smokeBreak(ui:Controls,scene:T.Scene,world:World,cam:T.PerspectiveCamera){
  const state=smoking(cue=>smokeSound(cue,ui.audio,sound.muted)),group=new T.Group(),carry={x:0,z:0}
  let view:ReturnType<typeof smoker>|undefined
  scene.add(group)
  ui.smoke=state
  return {
    group,state,
    get view(){return view},
    restore(){view?.restore()},
    frame(person:Awaited<ReturnType<typeof walker>>|undefined,dt:number,hidden:boolean,dx:number,dz:number){
      if(ui.operator||noSmoking(ui.player))state.stop()
      if(!view){
        if(state.stage==='out'||!person)return
        view=smoker(person.body,person.arms,(x,z,y)=>world.ground(x,z,y))
        group.add(view.group)
      }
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

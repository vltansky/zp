import * as T from 'three'
import {beacon} from './games/marks.ts'
import type {World} from './geography.ts'
import type {Point} from './types.ts'

// The delivery game's mark over a map pin. It is built with the first pin
// and stays hidden until its shaders are compiled, so setting one costs no
// frame.
export function goalBeacon(scene:T.Scene,world:World,calm:boolean,compile:(group:T.Object3D)=>Promise<unknown>){
  const group=new T.Group()
  group.visible=false
  scene.add(group)
  let mark:ReturnType<typeof beacon>|undefined,ready=false,shown:Point|undefined
  return (goal:Point|undefined,dt:number)=>{
    if(goal&&!mark){
      mark=beacon(group,world,5,calm)
      void compile(group).catch(()=>{}).then(()=>{ready=true})// It also compiles on first draw.
    }
    if(goal&&goal!==shown)mark!.at(goal)
    shown=goal
    group.visible=!!goal&&ready
    if(group.visible)mark!.frame(dt,0)
  }
}

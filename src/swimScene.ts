import type * as T from 'three'
import {swimFoam} from './swimFoam.ts'
import type {Player} from './motion.ts'
import type {Stroke} from './swimming.ts'

export type Swimming={x:number;surface:number;z:number;yaw:number;stroke:Stroke}

// Foam and drops for the player and the people seen online. Nothing is
// built until somebody is in the water.
export function swimScene(parent:T.Group,compile:(group:T.Object3D)=>Promise<unknown>){
  let foam:ReturnType<typeof swimFoam>|undefined,ready=false,swim:Player['swim'],age=99,pulls=0,began=0
  return (p:Player,others:readonly Swimming[],facing:number,dt:number,now:number,height:number)=>{
    if(!foam){
      if(!p.swim&&!others.length)return
      foam=swimFoam();began=now
      const {group}=foam
      void compile(group).catch(error=>console.warn('swim materials',error)).finally(()=>{ready=true;parent.add(group)})
    }
    const own=p.swim
    age+=dt
    if(!ready)return
    foam.begin((now-began)*.001,height)
    if(own){
      if(own!==swim){
        pulls=own.stroke.pulls
        if(own.splash>1){
          age=0
          foam.splash(p.x,own.surface,p.z,Math.min(6.5,1.4+own.splash*.4),Math.min(90,10+own.splash*6))
        }
      }else if(own.stroke.pulls!==pulls){
        pulls=own.stroke.pulls
        if(own.stroke.fast>.5){
          const u=Math.sin(facing),v=-Math.cos(facing)
          foam.splash(p.x+u*.5,own.surface,p.z+v*.5,1.5,5)
          foam.splash(p.x-u*1.6,own.surface,p.z-v*1.6,1.7,5)
        }
      }
      foam.add(own.stroke,p.x,own.surface,p.z,facing,age)
    }
    swim=own
    for(const o of others)foam.add(o.stroke,o.x,o.surface,o.z,o.yaw)
    foam.end()
  }
}

import type {Point} from '../types.ts'
import {route} from './route.ts'
import type {Stage} from './types.ts'

// The dashed line from the car to the next address. It is planned again when
// the driver has left it.
const off=70
export function guideLine(stage:Stage,path?:Point[]){
  const {player:p,world}=stage
  let since=0,ticks=0,to:Point|undefined
  return {
    plan(target:Point){to=target;path=route(world,[p.x,p.z],target);since=0},
    frame(dt:number){
      since+=dt;ticks+=dt
      if(ticks<=.2||!to)return
      ticks=0
      const here:Point=[p.x,p.z],target=to
      if(since>3&&path&&Math.min(...path.map((q,i)=>i?segment(here,path![i-1],q):Infinity))>off)this.plan(target)
      stage.guide(here,path??[here,target])
    },
    stop(){to=undefined}
  }
}
function segment([x,z]:Point,a:Point,b:Point){
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)
}

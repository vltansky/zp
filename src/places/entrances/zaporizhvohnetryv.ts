import {office,gate,monument} from '../scenery/refractoryPlan.ts'
import type {EntrancePlace,Solid} from '../place.ts'

export const place:EntrancePlace={name:'zaporizhvohnetryv',approaches:[
  [gate,({p},push)=>{
    // Register the memorial from the adjacent short wall, keeping it
    // inside its approach cell even when the gate facade is unloaded.
    const half=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1])/2
    push(0,undefined,monument.map(({u,v,width,depth}):Solid=>[half+v,-u,depth,width]))
    push(3,undefined,[[0,.37,3.12,.74]])
    return true
  }],
  [office,(_,push)=>{
    push(3,undefined,[[-3.15,.41,.89,.82],[3.15,.41,.89,.82]])
    return true
  }],
]}

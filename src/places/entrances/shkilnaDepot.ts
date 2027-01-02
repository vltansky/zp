import {boiler,chimney,pipe,streetFrame} from '../scenery/shkilnaDepotPlan.ts'
import type {EntrancePlace,Solid} from '../place.ts'

// The heating main and the chimney stand outside the mapped footprint.
export const place:EntrancePlace={name:'shkilna-depot',approaches:[[boiler,(b,push)=>{
  const {edge,length,forward,local}=streetFrame(b.p),x=(s:number)=>forward?length/2-s:s-length/2
  const [s,out]=local(chimney.p),size=chimney.foot*2
  const solids:Solid[]=[[x((pipe.from+pipe.to)/2),pipe.out,pipe.to-pipe.from,pipe.radius*2],[x(s),out,size,size]]
  push(edge,undefined,solids)
  return true
}]]}

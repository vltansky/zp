import type {Face} from './masonry.ts'
import type {Site} from './streetDamage.ts'

export type Front={angle:number,width:number,height:number}
export type Bay=Site&{y:number,front:Front}
// Record the final drawn bays, after grade, doorway and accessibility filters.
// Parallel page generators must never share a current facade.
export const fronts=new WeakMap<object,Bay[]>()
export function markFront(f:Face,kind:'gate'|'window',u:number,y:number,width:number,height:number,d:number){
  const list=fronts.get(f.batches)
  if(!list||width<.35||height<.4)return
  list.push({kind,x:f.x+u*f.u-d*f.v,z:f.z+u*f.v+d*f.u,y,front:{angle:Math.atan2(f.v,f.u),width,height}})
}

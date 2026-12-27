import type {Prop} from './damageParts.ts'
import type {MapDetail} from './mapDetail.ts'
import {halfWidth} from './barrierStyle.ts'
export const panels=new WeakMap<MapDetail,Prop[]>()
// Use the exact same segments for swept discs and drawing. A car straddling a
// seam must hit the next upright even after knocking down the first one.
export function panelAt(record:MapDetail,x:number,z:number,r:number){
  const row=panels.get(record)
  if(!row)return
  const [[a,b],[u,v]]=record.p,dx=u-a,dz=v-b
  const t=((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)
  for(const prop of row){
    if(prop.down)continue
    const {i,n}=prop.panel!
    const k=Math.min((i+1)/n,Math.max(i/n,t))
    if((x-a-dx*k)**2+(z-b-dz*k)**2<(r+halfWidth(record))**2)return prop
  }
  return null
}

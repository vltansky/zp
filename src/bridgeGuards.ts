import type {Edge,World} from './geography.ts'
import {bridgeShoulder} from './tramPlan.ts'
import {onPoliakSpan} from './poliakSpan.ts'
import {damName,across,along} from './damba.ts'

export function guardBlocked(w:World,edges:Edge[],x:number,z:number,radius:number,level?:number){
  for(const e of edges){
    const {a,b,len,r}=e
    if(w.damCrossings.has(r.id)||w.riverBridges.has(r.id)||onPoliakSpan(r)||r.name===damName)continue
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const t=(x-a[0])*u+(z-a[1])*v,side=(z-a[1])*u-(x-a[0])*v
    if(Math.hypot(Math.max(-t,0,t-len),Math.abs(side)-r.w/2-1.59)>radius+.055)continue
    if(Math.abs(across(...a))<18&&along(...a)>219&&along(...a)<650)continue
    // Sample the same panel midpoint as street.ts. A neighbouring panel
    // may have an opening at a road junction or beside a tram line.
    const n=Math.ceil(len/6),s=(Math.min(n-1,Math.max(0,Math.floor(t*n/len)))+.5)*len/n
    if(!bridgeShoulder(w,e,a[0]+s*u,a[1]+s*v,Math.sign(side)).guard)continue
    // The road below and the camera above the rail remain unobstructed.
    const y=Math.max(w.height(x,z),w.deck(e,Math.min(1,Math.max(0,t/len)))+.14)
    if(Math.abs((level??w.ground(x,z,undefined,true))-y)<1.15)return true
  }
  return false
}

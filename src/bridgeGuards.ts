import type {Edge,World} from './geography.ts'
import {bridgeShoulder} from './tramPlan.ts'
import {onPoliakSpan} from './poliakSpan.ts'
import {damName,across,along} from './damba.ts'

// Use the same panel midpoint as bridgeDeck.ts. The next panel may
// have a junction opening or share a slab with a neighbouring tram.
export function guardedShoulder(w:World,e:Edge,t:number,side:number){
  const {a,b,len,r}=e
  if(w.damCrossings.has(r.id)||w.riverBridges.has(r.id)||onPoliakSpan(r)||r.name===damName)return 0
  if(Math.abs(across(...a))<18&&along(...a)>219&&along(...a)<650)return 0
  const n=Math.ceil(len/6),s=(Math.min(n-1,Math.max(0,Math.floor(t*n/len)))+.5)*len/n
  const shoulder=bridgeShoulder(w,e,a[0]+s*((b[0]-a[0])/len),a[1]+s*((b[1]-a[1])/len),Math.sign(side))
  return shoulder.guard?shoulder.width:0
}

export function guardBlocked(w:World,edges:Edge[],x:number,z:number,radius:number,level?:number,lazyY?:number,lazyDrive=false){
  let resolved=level
  for(const e of edges){
    const {a,b,len,r}=e
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const t=(x-a[0])*u+(z-a[1])*v,side=(z-a[1])*u-(x-a[0])*v
    if(Math.hypot(Math.max(-t,0,t-len),Math.abs(side)-r.w/2-1.59)>radius+.055)continue
    if(!guardedShoulder(w,e,t,side))continue
    // The road below and the camera above the rail remain unobstructed.
    const y=Math.max(w.height(x,z),w.deck(e,Math.min(1,Math.max(0,t/len)))+.14)
    if(resolved===undefined)resolved=lazyY!==undefined?w.ground(x,z,lazyY,lazyDrive):w.ground(x,z,undefined,true)
    if(Math.abs(resolved-y)<1.15)return true
  }
  return false
}

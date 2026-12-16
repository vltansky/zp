import {courtArches} from './courtyardArchPlan.ts'
import type {World} from './geography.ts'
import {profiles,cornices,delegated} from './profiles.ts'
import {shopfronts,walls} from './storefronts.ts'
import type {Building,Point} from './types.ts'

type Wall={a:Point,end:Point,length:number}
interface End {other:Building;depth:number}
export const alleyEnds=new WeakMap<Building,Map<Point,End>>()

// Both rings wind clockwise. The opposite edge must run in reverse,
// span at least the middle 70% and lie outside the current footprint.
export function overlap({a:[x,z],end,length}:Wall,p:Point,q:Point){
  const u=(end[0]-x)/length,v=(end[1]-z)/length
  if((p[0]-x)*u+(p[1]-z)*v<length*.85||(q[0]-x)*u+(q[1]-z)*v>length*.15)return
  const left=(p[1]-z)*u-(p[0]-x)*v,right=(q[1]-z)*u-(q[0]-x)*v
  const depth=(left+right)/2
  if(Math.abs(left-right)<=1.55&&depth>=2&&depth<=8)return depth
}

export function indexAlleyEnds(world:World){
  const cache=new Map<Building,Wall[]>()
  const faces=(b:Building)=>{
    const hit=cache.get(b)
    if(hit)return hit
    const result=walls(b)
    cache.set(b,result)
    return result
  }
  for(const b of world.city.buildings){
    alleyEnds.delete(b)
    // The survey of Metalurhiv 16 owns the street wall only. Its short
    // return still faces the constricted lane beside Sobornyi 220.
    if((b.type!=='apartments'&&b.type!=='residential')||(b.levels??5)<3||
       (profiles.has(b.id)&&b.id!==163553678)||cornices.has(b.id)||delegated.has(b.id)||courtArches.has(b))continue
    const faceList=faces(b)
    const widest=Math.max(...faceList.map(f=>f.length))
    for(const f of faceList){
      const {a,end,length:l}=f
      if(l<6||l>18||widest<=l*1.65||shopfronts.get(b)?.has(a))continue
      const u=(end[0]-a[0])/l,v=(end[1]-a[1])/l
      const atDoor=([x,z]:Point)=>Math.abs((x-a[0])*v-(z-a[1])*u)<.35&&Math.abs((x-a[0])*u+(z-a[1])*v-l/2)<l/2+.5
      if(b.entrances?.some(atDoor)||world.doors.get(b)?.some(d=>atDoor(d.p)))continue
      // Query halfway across the gap. The spatial index has a three metre
      // margin, so a neighbour eight metres away may live in another tile.
      let best:End|undefined
      for(const other of world.near(a[0]+u*l/2-v*5,a[1]+v*l/2+u*5).walls){
        if(b===other||!other.number||(other.levels??3)<2)continue
        for(const side of faces(other)){
          const depth=overlap(f,side.a,side.end)
          if(depth!==undefined&&(!best||depth<best.depth))best={depth,other}
        }
      }
      if(!best)continue
      let ends=alleyEnds.get(b)
      if(!ends)alleyEnds.set(b,ends=new Map())
      ends.set(a,best)
    }
  }
}

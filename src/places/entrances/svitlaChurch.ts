import type {Staircase} from '../../entrances.ts'
import {riser,tread} from '../../stairDimensions.ts'
import type {Building,Elevation} from '../../types.ts'
import type {EntrancePlace} from '../place.ts'

export const churchId=98977331
// Street-facing edge of the T plan. The flight is fitted to the photographs;
// the outermost tread follows the local ground instead of floating above it.
export const pillars=[-7.25,-3.35,3.35,7.25] as const
export const stair:Staircase={edge:6,center:.5,width:15.8,landing:2.55,count:20,rise:0,flare:0,
  floor(x,z,u,v,height){
    const toe=stair.landing+stair.count*tread
    return height(x-v*toe,z+u*toe)+stair.count*riser
  }}
export function landing(b:Building,height:Elevation){
  const a=b.p[7],c=b.p[6],w=Math.hypot(c[0]-a[0],c[1]-a[1])
  return stair.floor!((a[0]+c[0])/2,(a[1]+c[1])/2,(c[0]-a[0])/w,(c[1]-a[1])/w,height,stair)
}
export const place:EntrancePlace={name:'svitla-church',approaches:[[churchId,(b,push)=>{
  if(b.p.length!==8)return false
  push(stair.edge,stair,pillars.map(x=>[x,2.1,.65,.65] as const))
  return true
}]]}

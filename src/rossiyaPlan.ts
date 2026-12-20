import type {Staircase} from './entrances.ts'

export const rossiyaId=469896875
export const basin={offset:2,out:12,width:18,depth:6.6}
export const terrace=4.4
// North wall runs east to west in the entrance frame. The lower landing
// starts exactly at the last upper tread so contact never drops to grade.
export function flights(length:number,tread:number,riser:number):Staircase[]{
  const upper:Staircase={edge:1,center:17/length,side:-1,width:3,landing:1.3,count:18,rise:terrace,flare:0}
  const landing=1.1
  return [upper,{...upper,center:(17-upper.landing-upper.count*tread-landing)/length,
    landing,count:20,rise:terrace-upper.count*riser}]
}

// A memory of the club, reached only from the top of the outside stair.
// Keep its floor inside the empty second storey, invisible from the park.
export const club={x:451,z:269,halfWidth:6.2,halfDepth:6.8,landing:[464,248] as const}
export const desks=[-2.5,.6,3.7]
export function clubClear(x:number,z:number){
  const u=Math.abs(x-club.x),v=z-club.z
  if(u>club.halfWidth-.33||Math.abs(v)>club.halfDepth-.33)return false
  return u<.93||u>5.77||!desks.some(row=>v>row-1.46&&v<row+.77)
}

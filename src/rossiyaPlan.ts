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
export const club={x:455.6,z:269,halfWidth:8.4,halfDepth:6.8,landing:[464,248] as const}
// The same beam lines set the pillar centres, window bays and collisions.
export const beamLines=[-4.4,-1.3,1.8,4.9]
export const column={offset:1.75,width:.44,lines:beamLines.slice(1)}
// Both runs follow the long window wall. Seats project into the aisle.
export const clubRow={offset:club.halfWidth-1,count:9,pitch:1.25,depth:.92}
export function clubClear(x:number,z:number){
  const u=Math.abs(x-club.x),v=z-club.z
  if(x-club.x>club.halfWidth-.76||u>club.halfWidth-.44||Math.abs(v)>club.halfDepth-.44)return false
  const dx=Math.max(0,Math.abs(u-column.offset)-column.width/2)
  if(dx<.32&&column.lines.some(z=>Math.hypot(dx,Math.max(0,Math.abs(v-z)-column.width/2))<.32))return false
  const {offset,count,pitch,depth}=clubRow
  const along=Math.max(0,Math.abs(v)-count*pitch/2)
  if(Math.hypot(Math.max(0,Math.abs(u-offset)-depth/2),along)<.32)return false
  return u<offset-1.42||Math.abs(v)>(count-1)*pitch/2+.57
}

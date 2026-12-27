import type {Point} from './types.ts'

// The street and horizon models overlap across the lower pool. Share the
// opening dimensions so that piers don't slide across glass at the handoff.
export function powerhousePlan(ring:Point[],tail:number,west:boolean){
  const roof=west?41.8:37.2,deck=tail+7.8
  const cx=ring.reduce((sum,p)=>sum+p[0],0)/ring.length
  const cz=ring.reduce((sum,p)=>sum+p[1],0)/ring.length
  const bays=(length:number)=>length<16?0:Math.max(2,Math.round(length/(west?18.5:11.6)))
  const monitor=west&&ring.length>=6?{
    yaw:-Math.atan2(ring[4][1]-ring[3][1],ring[4][0]-ring[3][0]),
    glass:158,cap:161
  }:undefined
  return {roof,deck,cx,cz,bays,monitor,lower:deck+(west?2.6:2.2),upper:roof-(west?3.2:2.6)}
}

export const intakeStart=42,intakeEnd=394,intakeStep=16

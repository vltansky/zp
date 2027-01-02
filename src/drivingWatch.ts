import type {Controls} from './control.ts'
import {drivingHud} from './drivingSkills.ts'
import type {Player} from './motion.ts'
import {patrolStops} from './patrolStop.ts'
import type {Traffic} from './traffic.ts'

// Whatever watches the player drive through traffic: the skill points, which
// phones have no room for, and the police.
export function drivingWatch(ui:Controls,traffic:Traffic,crowd:{readonly following:boolean}){
  const skills=ui.touch?undefined:drivingHud(),patrol=patrolStops(ui,traffic)
  return (p:Player,dt:number,enabled:boolean,paused:boolean)=>{
    skills?.(p,traffic,dt,enabled,paused)
    // Someone else's traffic cannot be told to stop this player, and a stop here
    // would look odd to a neighbour who sees the same cars.
    if(!paused)patrol(p,dt,enabled&&ui.traffic&&!crowd.following&&!traffic.guests.length)
  }
}

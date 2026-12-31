import type {Player} from './motion.ts'
import type {Lane} from './trafficLanes.ts'
import type {Motorist,Traffic} from './traffic.ts'

const noLane=undefined as unknown as Lane

// A copy for the player to drive. The original leaves the street, and in a
// shared city it goes on driving for the player whose traffic it belongs to.
export function takeBus(c:Motorist):Motorist{
  return {...c,lane:noLane,exit:noLane,waiting:undefined,knock:undefined,committed:undefined,drift:undefined,dodge:undefined,startled:false,braking:false,
    service:{...c.service!,atStop:undefined,entering:undefined,onboard:undefined,passenger:false,remaining:0}}
}

// Runs once a frame. The street traffic draws the bus wherever the player
// drives or left it, with its doors open while it waits.
export function takenBus(){
  let mine:Motorist|undefined
  return (p:Player,traffic:Pick<Traffic,'worn'>,dt:number)=>{
    const bus=p.borrowed?.bus,at=p.drive?p:p.waiting
    if(!bus||!at){
      // A game may dress the player's car as a minibus of its own.
      if(mine&&traffic.worn===mine)traffic.worn=undefined
      mine=undefined
      return
    }
    traffic.worn=mine=bus
    const yaw=Math.atan2(bus.u,-bus.v),turn=Math.atan2(Math.sin(at.yaw-yaw),Math.cos(at.yaw-yaw))
    const run=p.drive?p.speed*dt:0
    bus.x=at.x;bus.y=at.y;bus.z=at.z;bus.u=Math.sin(at.yaw);bus.v=-Math.cos(at.yaw)
    bus.speed=p.drive?Math.abs(p.speed):0;bus.metres+=run;bus.braking=p.drive&&p.braking
    bus.curvature=Math.abs(run)>.01?turn/run:0;bus.sweep=(bus.sweep??0)+turn
    const s=bus.service!
    s.door=Math.max(0,Math.min(1,s.door+(p.drive?-dt:dt)/1.1))
  }
}

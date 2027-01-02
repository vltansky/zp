import {busOffset,callsAt,type BusNetwork,type Service} from './busNetwork.ts'
import {lostContact} from './trolleyContact.ts'
import type {Player} from './motion.ts'
import type {Lane} from './trafficLanes.ts'
import type {Motorist,Traffic} from './traffic.ts'

const noLane=undefined as unknown as Lane

// A copy for the player to drive. A bus past its terminus goes back into service,
// or its number would be gone the moment the player takes it (#630). The original leaves the street, and in a
// shared city it goes on driving for the player whose traffic it belongs to.
export function takeBus(c:Motorist):Motorist{
  return {...c,lane:noLane,exit:noLane,waiting:undefined,knock:undefined,committed:undefined,drift:undefined,dodge:undefined,startled:false,braking:false,
    service:{...c.service!,atStop:undefined,entering:undefined,onboard:undefined,passenger:false,remaining:0,
      terminal:false,noMoreStops:false,outOfService:!c.service!.line.id}}
}

// Only the platforms the scheduled vehicle would call at, on its own
// carriageway. Some older relations have paths but no ordered node list.
// One that only passes through has no line and may call anywhere.
function platforms(network:BusNetwork,s:Service){
  const stops=[]
  for(const list of network.stops.values())for(const b of list){
    if(s.line.id&&!callsAt(b,s.line))continue
    const {lane,at,id}=b,{a,u,v}=lane,side=busOffset(lane,at)
    stops.push({id,u,v,x:a[0]+at*u-side*v,z:a[1]+at*v+side*u})
  }
  return stops
}

function approach(bus:Motorist,s:Service,stops:ReturnType<typeof platforms>){
  let gap=Infinity,id=0,at=false
  for(const b of stops){
    const x=b.x-bus.x,z=b.z-bus.z
    if(b.u*bus.u+b.v*bus.v<.65||x*b.u+z*b.v< -6)continue
    const d=Math.hypot(x,z)
    if(d>750||d>=gap||Math.abs(x*b.v-z*b.u)>Math.max(5,d*.55))continue
    if(s.last===b.id&&d<16)continue
    gap=d;id=b.id;at=d<6&&Math.abs(x*b.v-z*b.u)<2.5
  }
  const dest=s.destination??={id:0,gap:0,at:false,open:false,served:0}
  if(bus.speed>.1)dest.open=false
  dest.id=id;dest.gap=gap;dest.at=at
}

// The driver opens anywhere at a standstill. Only a stop counts as served.
export function trolleyDoors(s:Service){
  const dest=s.destination
  if(!dest)return
  if(dest.open&&dest.at){
    dest.served++
    s.last=dest.id
  }
  dest.open=!dest.open
}

// Runs once a frame. The street traffic draws the bus wherever the player
// drives or left it, with its doors open while it waits.
export function takenBus(){
  let mine:Motorist|undefined
  let stops:ReturnType<typeof platforms>=[]
  return (p:Player,traffic:Pick<Traffic,'worn'>&Partial<Pick<Traffic,'buses'|'trolleys'>>,dt:number)=>{
    const bus=p.borrowed?.bus,at=p.drive?p:p.waiting
    if(!bus||!at){
      // A game may dress the player's car as a minibus of its own.
      if(mine&&traffic.worn===mine)traffic.worn=undefined
      mine=undefined
      return
    }
    const s=bus.service!
    const network=s.trolley?traffic.trolleys:traffic.buses
    if(mine!==bus&&network)stops=platforms(network,s)
    traffic.worn=mine=bus
    const yaw=Math.atan2(bus.u,-bus.v),turn=Math.atan2(Math.sin(at.yaw-yaw),Math.cos(at.yaw-yaw))
    const run=p.drive?p.speed*dt:0
    bus.x=at.x;bus.y=at.y;bus.z=at.z;bus.u=Math.sin(at.yaw);bus.v=-Math.cos(at.yaw)
    bus.speed=p.drive?Math.abs(p.speed):0;bus.metres+=run;bus.braking=p.drive&&p.braking
    bus.curvature=Math.abs(run)>.01?turn/run:0;bus.sweep=(bus.sweep??0)+turn
    if(p.drive&&network){
      // Only trolleybuses draw current. A diesel bus or marshrutka off the
      // wired streets kept its speed and never showed «Немає контакту з дротами» (#976).
      if(s.trolley||s.trolleybus)lostContact(p.world,bus,s,dt)
      else s.unwired=0
      approach(bus,s,stops)
    }else if(s.destination)s.destination.open=false
    s.door=Math.max(0,Math.min(1,s.door+(p.drive&&!s.destination?.open?-dt:dt)/1.1))
  }
}

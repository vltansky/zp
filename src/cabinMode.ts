import type {Shell} from './rain.ts'
import type {Player} from './motion.ts'

// Lighting reads this mode on foot without loading dashboards or engine samples.
export const cabin={on:false}
// Looking back, photos and fixed reference frames keep the outside camera.
// Only the garage cars have a dashboard, so a bus is driven from outside too.
export const inCabin=(p:Pick<Player,'drive'|'rear'>&{bulk?:unknown},still:boolean)=>cabin.on&&p.drive&&!p.rear&&!still&&!p.bulk

type RailSeat={passenger?:boolean;driver?:unknown}
export const inTram=(t:RailSeat)=>!!t.passenger||!!t.driver&&cabin.on

type Seat=Pick<Player,'x'|'y'|'z'|'yaw'|'drive'|'rear'>&{
  trip?:{tram?:RailSeat;car:{x:number;z:number;u:number;v:number;service?:{coach?:boolean;trolleybus?:boolean}}}
}

// Each particle pass owns its scratch shell. Never retain the other pass's
// position across a camera change or a transfer from a coach to a car.
export function vehicleShell(p:Seat,c:Shell){
  if(p.trip?.tram&&!inTram(p.trip.tram))return
  if(p.trip){
    const {car}=p.trip
    c.x=car.x;c.z=car.z;c.yaw=Math.atan2(car.u,-car.v);c.half=1.32;c.length=p.trip.tram?7.3:car.service?.coach||car.service?.trolleybus?6.2:3.3
  }else if(inCabin(p,false)){
    c.x=p.x;c.z=p.z;c.yaw=p.yaw;c.half=.86;c.length=1.75
  }else return
  c.y=p.y+1.2
  return c
}

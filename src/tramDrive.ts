import type {Player} from './motion.ts'
import type {Service} from './busNetwork.ts'
import {tramStops} from './tramTrack.ts'
import {releaseSeat} from './passenger.ts'
import {halfLength,halfWidth,tramDoors,type Tram} from './trams.ts'

// The player at the controls of a tram. Trams.frame moves it along the rails
// with the driver's inputs; the rest of the game sees a ride, `Player.trip`.
const reach=halfWidth+1.7
const shy=(p:Player)=>p.drive||p.trip||p.ride||p.swim||p.seat||p.inClub||p.passage||p.roof||p.craft?.active||p.belowStreet||Math.abs(p.vertical)>.1

// A standing tram within reach of its doors, from either side. Whoever steps
// on the rails ahead of a moving one makes it stop.
export function nearbyTram(p:Player,trams:readonly Tram[]){
  if(shy(p))return
  let best=reach,found:Tram|undefined
  for(const t of trams){
    const dx=p.x-t.x,dz=p.z-t.z
    if(Math.abs(dx)>11||Math.abs(dz)>11||t.speed>.6||t.driver||t.passenger)continue
    const along=Math.abs(dx*t.u+dz*t.v),across=Math.abs(dx*t.v-dz*t.u)
    if(along>halfLength+1.5||across>=best||Math.abs((t.yFront+t.yRear)/2-p.y)>1.8)continue
    best=across;found=t
  }
  return found
}

export function takeTram(p:Player,t:Tram){
  t.driver={gas:0,fast:false,brake:false,open:false,served:0,held:0,cut:false,end:false}
  t.dwell=0;t.blocked=false
  join(p,t)
}

const open=(t:Tram)=>!!t.line&&!t.driver&&t.speed===0&&t.dwell>1.4&&t.door>=.99

// The platform is on the right. Sample from the edge of the car to the
// player so that a railing or a lower street cannot serve as a platform.
function clear(p:Player,t:Tram,along:number,x:number,z:number){
  const a=t.x+t.u*along-t.v*1.68,b=t.z+t.v*along+t.u*1.68
  const steps=Math.max(1,Math.ceil(Math.hypot(x-a,z-b)/.15))
  for(let i=0;i<=steps;i++){
    const u=a+(x-a)*i/steps,v=b+(z-b)*i/steps
    if(!p.free(u,v,false)||Math.abs(p.world.ground(u,v,p.y)-p.y)>.85)return false
  }
  return true
}
export function canRideTram(p:Player,t:Tram){
  if(shy(p)||!open(t)||t.passenger||Math.abs((t.yFront+t.yRear)/2-p.y)>1)return false
  const dx=p.x-t.x,dz=p.z-t.z,side=dz*t.u-dx*t.v,along=dx*t.u+dz*t.v
  return side>=halfWidth&&side<reach&&tramDoors.some(a=>Math.abs(a-along)<1.65&&clear(p,t,a,p.x,p.z))
}
export function rideTram(p:Player,t:Tram){
  if(!canRideTram(p,t))return false
  t.passenger=true
  join(p,t)
  p.view=-.34;p.pitch=-.1
  return true
}
function join(p:Player,t:Tram){
  const service={coach:true,line:{id:0,ref:t.line?.ref??'',stops:[],ways:[]},door:0,remaining:0,outOfService:false} as unknown as Service
  p.trip={tram:t,origin:[p.x,p.z],requested:false,car:{service,seed:t.seed,x:t.x,z:t.z,u:t.u,v:t.v,speed:0} as NonNullable<Player['trip']>['car']}
  p.speed=p.side=p.vertical=0;p.view=0;p.pitch=-.05;p.rear=false
  followTram(p)
}

// After the trams have moved. False when this one has left the map.
export function followTram(p:Player,trams?:readonly Tram[]){
  const trip=p.trip,t=trip?.tram
  if(!t)return false
  if(trams&&!trams.includes(t)){
    // A line can leave the map. Never drop a rider on the tracks there.
    if(t.passenger){p.x=trip.origin[0];p.z=trip.origin[1]}
    release(p)
    p.y=p.world.ground(p.x,p.z)
    return false
  }
  Object.assign(trip.car,{x:t.x,z:t.z,u:t.u,v:t.v,speed:t.speed})
  p.x=t.x;p.z=t.z;p.y=(t.yFront+t.yRear)/2;p.yaw=Math.atan2(t.u,-t.v)
  p.speed=t.speed;p.side=0
  return true
}

function release(p:Player){
  releaseSeat(p)
  p.speed=p.side=p.view=0
}

// Down the steps on the right, or on the left where a wall is in the way.
export function leaveTram(p:Player):'speed'|'blocked'|undefined{
  const t=p.trip!.tram!
  if(t.speed>.3||t.passenger&&!open(t))return 'speed'
  const passenger=t.passenger
  for(const side of [1.95,-1.95,2.6,-2.6,3.4,-3.4])for(const along of passenger?tramDoors:[...tramDoors,2.6,-2.6]){
    if(passenger&&side<0)continue
    const x=t.x+t.u*along-t.v*side,z=t.z+t.v*along+t.u*side,y=p.world.ground(x,z,p.y)
    if(Math.abs(y-p.y)>1||!p.free(x,z,false)||passenger&&!clear(p,t,along,x,z))continue
    release(p)
    // The next driver takes a moment.
    if(!passenger)t.dwell=6
    p.x=x;p.z=z;p.y=y;p.pitch=.04
    return
  }
  return 'blocked'
}

// The named stop closest to a player who asks for a tram.
export function nearestTramStop(p:{x:number;z:number}){
  let best=Infinity,found:typeof tramStops[number]|undefined
  for(const s of tramStops){
    const d=Math.hypot(s.p[0]-p.x,s.p[1]-p.z)
    if(s.name&&d<best){best=d;found=s}
  }
  return found&&{name:found.name!,p:[found.p[0],found.p[1]] as [number,number],away:best}
}

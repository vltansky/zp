import type {Player} from './motion.ts'
import type {Service} from './busNetwork.ts'
import {tramStops} from './tramTrack.ts'
import {halfLength,halfWidth,type Tram} from './trams.ts'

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
    if(Math.abs(dx)>11||Math.abs(dz)>11||t.speed>.6||t.driver)continue
    const along=Math.abs(dx*t.u+dz*t.v),across=Math.abs(dx*t.v-dz*t.u)
    if(along>halfLength+1.5||across>=best||Math.abs((t.yFront+t.yRear)/2-p.y)>1.8)continue
    best=across;found=t
  }
  return found
}

export function takeTram(p:Player,t:Tram){
  t.driver={gas:0,fast:false,brake:false,open:false,served:0,held:0,cut:false,end:false}
  t.dwell=0;t.blocked=false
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
    release(p)
    p.y=p.world.ground(p.x,p.z,p.y)
    return false
  }
  Object.assign(trip.car,{x:t.x,z:t.z,u:t.u,v:t.v,speed:t.speed})
  p.x=t.x;p.z=t.z;p.y=(t.yFront+t.yRear)/2;p.yaw=Math.atan2(t.u,-t.v)
  p.speed=t.speed;p.side=0
  return true
}

function release(p:Player){
  p.trip!.tram!.driver=undefined
  p.trip=undefined
  p.speed=p.side=p.view=0
}

// Down the steps on the right, or on the left where a wall is in the way.
export function leaveTram(p:Player):'speed'|'blocked'|undefined{
  const t=p.trip!.tram!
  if(t.speed>.3)return 'speed'
  for(const side of [1.95,-1.95,2.6,-2.6,3.4,-3.4])for(const along of [5.2,0,-5.2,2.6,-2.6]){
    const x=t.x+t.u*along-t.v*side,z=t.z+t.v*along+t.u*side,y=p.world.ground(x,z,p.y)
    if(Math.abs(y-p.y)>1||!p.free(x,z,false))continue
    release(p)
    // The next driver takes a moment.
    t.dwell=6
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

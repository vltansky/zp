import {longBody} from './bulk.ts'
import {Matrix4,Vector3} from 'three'
import {opening,stance} from './boarding.ts'
import {trolleyDoors} from './busDoors.ts'
import {vehiclePose} from './vehiclePose.ts'
import type {Player} from './motion.ts'
import type {Motorist} from './traffic.ts'
import type {Tram} from './trams.ts'
import type {Point} from './types.ts'

// With `tram` the player rides or drives it, see tramDrive.ts, and `car` only mirrors its pose.
export type Trip={car:Motorist;origin:Point;requested:boolean;tram?:Tram}
function open(c:Motorist){
  const s=c.service
  return s&&!s.outOfService&&s.atStop!==undefined&&s.door>=.99&&c.speed===0
}
// Outside the collision discs, including 32 cm for the player.
const trolleyOpenings=trolleyDoors.map(([x])=>x)
const coachOpening=[opening(true)],shuttleOpening=[opening(false)]
function doors(c:Motorist){
  const s=c.service!
  return longBody(s)?trolleyOpenings:s.coach?coachOpening:shuttleOpening
}
function kerb(c:Motorist,along:number,d=longBody(c.service)?1.62:stance(c.service!.coach)):Point{
  return [c.x+c.u*along-c.v*d,c.z+c.v*along+c.u*d]
}

// A clear landing beyond a rail or a waiting passenger is unreachable.
// Include the actual doorstep in both directions, even for a very short step.
function clearPath(p:Player,c:Motorist,along:number,x:number,z:number){
  const [u,v]=kerb(c,along)
  const steps=Math.max(1,Math.ceil(Math.hypot(x-u,z-v)/.15))
  for(let i=0;i<=steps;i++){
    const a=u+(x-u)*i/steps,b=v+(z-v)*i/steps
    if(!p.free(a,b,false)||Math.abs(p.y-p.world.ground(a,b))>.85)return false
  }
  return true
}

export function boardable(p:Player,cars:Motorist[]){
  if(p.drive||p.passage||p.trip||p.roof||p.swim||p.craft?.active||Math.abs(p.vertical)>.1)return
  let best=6.35,bus:Motorist|undefined
  for(const c of cars){
    if(!open(c)||c.service?.terminal||c.service?.passenger)continue
    for(const along of doors(c)){
      const [x,z]=kerb(c,along),dx=p.x-x,dz=p.z-z
      const d=Math.hypot(dx,dz)
      if(d>=best||dz*c.u-dx*c.v<-.1||!clearPath(p,c,along,p.x,p.z))continue
      best=d;bus=c
    }
  }
  return bus
}

// Reserve the front right seat separately from the standing NPC in the
// vestibule. Both riders use the same chassis pitch and roll as the shell.
export const windowSeat=(coach:boolean)=>coach?[1.85,1.24,.735] as const:[-.4,1.095,.584] as const
export const trolleySeat=[1.7,1.37,.98] as const
const chassis=new Matrix4(),eye=new Vector3()
export function boardPlayer(p:Player,car:Motorist){
  if(!boardable(p,[car]))return false
  p.trip={car,origin:[p.x,p.z],requested:false}
  car.service!.passenger=true
  p.speed=p.side=p.vertical=0
  p.view=.75;p.pitch=-.05
  followService(p)
  return true
}
export function followService(p:Player){
  const c=p.trip!.car
  const [x,y,z]=longBody(c.service)?trolleySeat:windowSeat(c.service!.coach)
  eye.set(x+.08,y+.65,z).applyMatrix4(vehiclePose(chassis,p.world,c))
  p.x=eye.x;p.z=eye.z;p.y=eye.y-1.64;p.yaw=Math.atan2(c.u,-c.v)
}
export function releaseSeat(p:Player){
  if(p.trip)p.trip.car.service!.passenger=false
  if(p.trip?.tram){p.trip.tram.driver=undefined;p.trip.tram.passenger=false}
  p.trip=undefined
}
export function leaveService(p:Player){
  if(!p.trip)return false
  const c=p.trip.car
  if(!open(c))return false
  for(const along of doors(c))for(const side of [2.3,2.8,3.3,3.8])for(const delta of [0,.65,-.65]){
    const [x,z]=kerb(c,along+delta,side),y=p.world.ground(x,z)
    if(!clearPath(p,c,along,x,z))continue
    releaseSeat(p)
    p.x=x;p.z=z;p.y=y;p.view=0;p.pitch=.04
    return true
  }
  return false
}

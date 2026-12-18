import {Matrix4,Vector3} from 'three'
import {opening,stance} from './boarding.ts'
import {vehiclePose} from './vehiclePose.ts'
import type {Player} from './motion.ts'
import type {Motorist} from './traffic.ts'
import type {Point} from './types.ts'

export type Trip={car:Motorist;origin:Point;requested:boolean}
function open(c:Motorist){
  const s=c.service
  return s&&!s.outOfService&&s.atStop!==undefined&&s.door>=.99&&c.speed===0
}
function kerb(c:Motorist,d:number,shift=0):Point{
  const along=opening(c.service!.coach)+shift
  return [c.x+c.u*along-c.v*d,c.z+c.v*along+c.u*d]
}

export function boardable(p:Player,cars:Motorist[]){
  if(p.drive||p.passage||p.trip||Math.abs(p.vertical)>.1)return
  let best=6.35,bus:Motorist|undefined
  for(const c of cars){
    if(!open(c))continue
    const [x,z]=kerb(c,stance(c.service!.coach)),dx=p.x-x,dz=p.z-z
    const d=Math.hypot(dx,dz)
    if(d>=best||dz*c.u-dx*c.v<-.1||Math.abs(p.y-p.world.ground(x,z))>.85)continue
    // The platform can sit behind the shelter. Don't board through its
    // back wall, a building or a different road level.
    let clear=true
    for(let i=.25;i<d;i+=.25){
      const u=x+dx*i/d,v=z+dz*i/d
      if(!p.free(u,v,false)||Math.abs(p.y-p.world.ground(u,v))>.85){clear=false;break}
    }
    if(clear){best=d;bus=c}
  }
  return bus
}

// Reserve the front right seat separately from the standing NPC in the
// vestibule. Both riders use the same chassis pitch and roll as the shell.
export const windowSeat=(coach:boolean)=>coach?[1.85,1.24,.735] as const:[-.4,1.095,.584] as const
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
  const [x,y,z]=windowSeat(c.service!.coach)
  eye.set(x+.08,y+.65,z).applyMatrix4(vehiclePose(chassis,p.world,c))
  p.x=eye.x;p.z=eye.z;p.y=eye.y-1.64;p.yaw=Math.atan2(c.u,-c.v)
}
export function releaseSeat(p:Player){
  if(p.trip)p.trip.car.service!.passenger=false
  p.trip=undefined
}
export function leaveService(p:Player){
  if(!p.trip)return false
  const c=p.trip.car
  if(!open(c))return false
  for(const side of [2.3,2.8,3.3,3.8])for(const delta of [0,.65,-.65]){
    const [x,z]=kerb(c,side,delta),y=p.world.ground(x,z)
    if(Math.abs(y-p.y)>.85||!p.free(x,z,false))continue
    releaseSeat(p)
    p.x=x;p.z=z;p.y=y;p.view=0;p.pitch=.04
    return true
  }
  return false
}

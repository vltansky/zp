import {responseModel} from './response.ts'
import type {Player} from './motion.ts'
import type {Motorist,Traffic} from './traffic.ts'
import {bulkOf} from './bulk.ts'
import {takeBus} from './takenBus.ts'
import type {LooseCars} from './looseCars.ts'
import {parkedModel,type Parked} from './vehicle.ts'
import {movingModel} from './vehiclePose.ts'

import {streetHandling as handling} from './carChoice.ts'

export type StreetCar={model:number;paint:number;seed:number;parked:boolean;metres:number;selected?:boolean;coat?:number;bus?:Motorist}
export type Pickup={x:number;y:number;z:number;yaw:number;speed:number;handling:number;body:StreetCar;take:()=>void}

export function nearbyCar(p:Player,traffic:Traffic,rows:readonly [number,Parked,boolean][],loose:LooseCars,drop?:(c:Motorist)=>void){
  if(p.drive||p.trip||p.ride||p.swim||p.inClub||p.passage||p.roof||p.craft?.active||p.belowStreet)return
  // Distance to the centre line, including the doors and both bumpers.
  function distance(x:number,z:number,u:number,v:number,half=1.3){
    const dx=p.x-x,dz=p.z-z
    const along=Math.max(0,Math.abs(dx*u+dz*v)-half)
    return along*along+(dx*v-dz*u)**2
  }
  const own=p.byCar&&p.waiting
  let best=own?distance(own.x,own.z,Math.sin(own.yaw),-Math.cos(own.yaw),p.bulk?.half):2.36**2
  let pick:Pickup|undefined
  for(const c of traffic.cars){
    const {service}=c,reach=service?8:4
    if(c.dash||Math.abs(p.x-c.x)>reach||Math.abs(p.z-c.z)>reach)continue
    const {x,z,u,v,shape,paint}=c,d=distance(x,z,u,v,service?bulkOf(service).half:undefined)
    if(d>=best||c.bike)continue
    const response=responseModel(c)
    if(response===11)continue // Patrol cars stay in service.
    const y=p.world.ground(x,z,!c.lane||c.lane.road.bridge?undefined:p.world.height(x,z),true)
    if(Math.abs(p.y-y)>=1.6)continue
    const model=response||movingModel(shape)
    best=d
    pick={x,y,z,yaw:Math.atan2(u,-v),handling:service?p.model:handling[model],speed:c.knock?0:c.speed,
      body:{model,paint,seed:shape,parked:false,metres:c.metres,bus:service&&takeBus(c)},
      take:()=>{traffic.cars=traffic.cars.filter(other=>other!==c);drop?.(c)}}
  }
  for(const [,car] of rows){
    const [x,y,z,a,,paint,,seed=paint]=car
    if(Math.abs(p.x-x)>4||Math.abs(p.z-z)>4||Math.abs(p.y-y)>=1.6)continue
    const u=Math.cos(a),v=-Math.sin(a),d=distance(x,z,u,v)
    if(d>=best)continue
    const model=parkedModel(car)
    best=d
    pick={x,y,z,yaw:Math.atan2(u,-v),handling:handling[model],speed:0,body:{model,paint,seed,parked:true,metres:0},
      take:()=>loose.take(car)}
  }
  return pick
}

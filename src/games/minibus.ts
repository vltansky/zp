import {tr} from '../i18n.ts'
import type {Point} from '../types.ts'
import {busLine} from '../busNetwork.ts'
import {periodVehicle} from '../periodFleet.ts'
import type {Motorist} from '../traffic.ts'
import type {Lane} from '../trafficLanes.ts'
import type {Cargo} from './delivery.ts'
import {seat} from './drive.ts'
import type {Stage} from './types.ts'

// Route 93 in busRoutes.ts.
const line=-93
/** Puts the player behind the wheel of a No. 93 and lets the saloon complain about the driving. */
export function minibus(stage:Stage,[sx,sz]:Point,[u,v]:Point){
  const {player:p}=stage
  seat(stage,{x:sx,z:sz,yaw:Math.atan2(u,-v)},false)
  // The player steers it, so it follows no lane, like a mirrored car.
  const lane=undefined as unknown as Lane
  // The minibus is drawn with the street traffic around the player's own car,
  // whose size and handling stay in charge.
  const van:Motorist={lane,exit:lane,at:0,seed:933,x:p.x,z:p.z,u,v,speed:0,cruise:0,paint:.01,shape:.07,metres:0,braking:false,
    service:{coach:false,line:busLine(line),vehicle:periodVehicle('93'),shuttle:'Ruta',door:0,remaining:0,outOfService:false}}
  stage.wear(van)
  let x=p.x,z=p.z,vx=0,vz=0,yaw=p.yaw
  const follow=(dt:number,door:number)=>{
    const turn=Math.atan2(Math.sin(p.yaw-yaw),Math.cos(p.yaw-yaw)),run=p.speed*dt
    yaw=p.yaw
    Object.assign(van,{x:p.x,z:p.z,u:Math.sin(p.yaw),v:-Math.cos(p.yaw),speed:Math.abs(p.speed),metres:van.metres+run,braking:p.braking,
      curvature:Math.abs(run)>.01?turn/run:0,sweep:(van.sweep??0)+turn})
    van.service!.door=door
  }
  follow(0,0)
  return {
    follow,
    /** One frame of the ride. Without passengers there is nobody to shake. */
    ride(dt:number,cargo:Cargo|undefined){
      const placed=Math.hypot(p.x-x,p.z-z)>Math.hypot(vx,vz)*dt+1.5
      x=p.x;z=p.z
      const ux=p.drive?p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw):0,uz=p.drive?p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw):0
      if(cargo){
        const before=cargo.condition,crash=placed||!p.drive?0:cargo.ride(vx,vz,ux,uz,dt)
        if(crash>4)stage.toast(tr('«Не дрова везете!»'))
        else if(Math.floor(before*5)>Math.floor(cargo.condition*5)&&cargo.condition<.8)stage.toast(tr('«Водію, легше на поворотах!»'))
      }
      vx=ux;vz=uz
    },
    dispose(){stage.wear(undefined)}
  }
}

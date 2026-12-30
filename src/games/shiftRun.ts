import {tr} from '../i18n.ts'
import {distance} from '../geography.ts'
import type {Point} from '../types.ts'
import {busLine} from '../busNetwork.ts'
import {periodVehicle} from '../periodFleet.ts'
import type {Motorist} from '../traffic.ts'
import type {Lane} from '../trafficLanes.ts'
import {beacon} from './marks.ts'
import {Drive,goals,reach,shifts,still} from './shift.ts'
import {seat} from './drive.ts'
import {route} from './route.ts'
import type {Game,Run,Stage} from './types.ts'

// Route 93 in busRoutes.ts.
const line=-93
function create(stage:Stage,level:number):Run{
  const round=shifts[level],{player:p,world}=stage,shift=new Drive(round),[u,v]=round.way
  stage.weather(round.hour,round.weather)
  seat(stage,{x:round.start[0],z:round.start[1],yaw:Math.atan2(u,-v)},false)
  const vehicle=periodVehicle(round.ref)
  // The player steers it, so it follows no lane, like a mirrored car.
  const lane=undefined as unknown as Lane
  // The minibus is drawn with the street traffic around the player's own car,
  // whose size and handling stay in charge.
  const van:Motorist={lane,exit:lane,at:0,seed:933,x:p.x,z:p.z,u,v,speed:0,cruise:0,paint:.01,shape:.07,metres:0,braking:false,
    service:{coach:false,line:busLine(line),vehicle,shuttle:'Ruta',door:0,remaining:0,outOfService:false}}
  stage.wear(van)
  const mark=beacon(stage.scene,world,reach,stage.calm)
  mark.at(shift.halt!.at)
  let x=p.x,z=p.z,vx=0,vz=0,since=9,ticks=1,warned=false,path:Point[]|undefined,yaw=p.yaw
  const follow=(dt:number)=>{
    const turn=Math.atan2(Math.sin(p.yaw-yaw),Math.cos(p.yaw-yaw)),run=p.speed*dt
    yaw=p.yaw
    Object.assign(van,{x:p.x,z:p.z,u:Math.sin(p.yaw),v:-Math.cos(p.yaw),speed:Math.abs(p.speed),metres:van.metres+run,braking:p.braking,
      curvature:Math.abs(run)>.01?turn/run:0,sweep:(van.sweep??0)+turn})
    van.service!.door=shift.door
  }
  follow(0)
  return {
    captures:false,
    frame(dt){
      const placed=Math.hypot(p.x-x,p.z-z)>Math.hypot(vx,vz)*dt+1.5
      x=p.x;z=p.z
      const ux=p.drive?p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw):0,uz=p.drive?p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw):0
      const before=shift.cargo.condition,crash=placed||!p.drive?0:shift.cargo.ride(vx,vz,ux,uz,dt)
      vx=ux;vz=uz
      if(crash>4)stage.toast(tr('«Не дрова везете!»'))
      else if(Math.floor(before*5)>Math.floor(shift.cargo.condition*5)&&shift.cargo.condition<.8)stage.toast(tr('«Водію, легше на поворотах!»'))
      const halt=shift.halt!,event=shift.frame(dt,x,z,p.drive?p.speed:9)
      if(p.drive)follow(dt)
      if(event==='served'||event==='done')stage.toast(halt.say)
      if(event==='served'){mark.at(shift.halt!.at);warned=false;since=9}
      else if(event)return shift.result()
      since+=dt;ticks+=dt
      if(ticks>.2){
        ticks=0
        // The avenue has one way there, so a look every few seconds is enough.
        if(since>4){path=route(world,[x,z],shift.halt!.at);since=0}
        stage.guide([x,z],path??[[x,z],shift.halt!.at])
      }
      if(!warned&&distance([x,z],shift.halt!.at)<reach&&Math.abs(p.speed)>still){warned=true;stage.toast(tr('Зупиніться в колі, двері відчиняться самі'))}
      mark.frame(dt,shift.held/shift.stay)
    },
    hud:()=>({left:Math.max(0,shift.left),
      line:!shift.halt?tr('Маршрут закінчено'):!p.drive?tr('Поверніться за кермо'):shift.held?tr('Посадка · ')+shift.halt.name:(shift.leg+1)+tr(' з ')+round.halts.length+' · '+shift.halt.name,
      meters:[{label:tr('Спокій у салоні'),value:shift.cargo.condition,low:shift.cargo.condition<round.keep},{label:tr('Пасажири'),value:shift.riders/18,text:String(shift.riders)}]}),
    probe:()=>shift,
    dispose(){mark.dispose();stage.wear(undefined)}
  }
}
export const game:Game={goals:l=>goals(shifts[l]),create,
  help:touch=>(touch?tr('Джойстик веде маршрутку.'):tr('W A S D ведуть маршрутку, пробіл гальмує ручником.'))+tr(' Зупиняйтеся в колі біля зупинки. Гальмуйте короткими натисками: різкі гальма, повороти й удари дратують пасажирів.')}

import {tr} from '../i18n.ts'
import {distance} from '../geography.ts'
import {beacon} from './marks.ts'
import {Trip,goals,near,rounds,wait} from './delivery.ts'
import {seat} from './drive.ts'
import {guideLine} from './guideLine.ts'
import {route} from './route.ts'
import type {Game,Run,Stage} from './types.ts'

function create(stage:Stage,level:number):Run{
  const round=rounds[level],{player:p,world}=stage,trip=new Trip(round)
  stage.weather(round.hour,round.weather)
  const path=route(world,round.start,round.stops[0].p)
  const ahead=path?.[Math.min(2,path.length-1)]??round.stops[0].p
  seat(stage,{x:round.start[0],z:round.start[1],yaw:Math.atan2(ahead[0]-round.start[0],round.start[1]-ahead[1])},false)
  const mark=beacon(stage.scene,world,near,stage.calm)
  mark.at(trip.stop.p)
  let x=p.x,z=p.z,vx=0,vz=0,warned=false
  const line=guideLine(stage),plan=()=>line.plan(trip.stop.p)
  // The first plan starts at the kerb. The car may have taken another lane.
  plan()
  return {
    captures:false,
    frame(dt){
      // X and a rescue from the river stop the car dead without a crash.
      const placed=Math.hypot(p.x-x,p.z-z)>Math.hypot(vx,vz)*dt+1.5
      x=p.x;z=p.z
      const ux=p.drive?p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw):0,uz=p.drive?p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw):0
      const crash=placed||!p.drive?0:trip.cargo.ride(vx,vz,ux,uz,dt)
      vx=ux;vz=uz
      if(crash>4)stage.toast(trip.cargo.condition>.5?tr('Обережно, ')+round.cargo.toLowerCase()+'!':tr('Вантаж ледве живий'))
      const stop=trip.stop,event=trip.frame(dt,x,z,p.drive?p.speed:9)
      if(event==='delivered'||event==='done')stage.toast(stop.say)
      if(event==='delivered'){mark.at(trip.stop.p);plan();warned=false}
      if(event&&event!=='delivered')return trip.result()
      line.frame(dt)
      if(!warned&&trip.stop&&distance([x,z],trip.stop.p)<near&&Math.abs(p.speed)>.8){warned=true;stage.toast(tr('Зупиніться в колі'))}
      mark.frame(dt,trip.held/wait)
    },
    hud:()=>({left:Math.max(0,trip.left),
      line:!trip.stop?tr('Усе доставлено'):p.drive?(trip.leg+1)+tr(' з ')+round.stops.length+' · '+trip.stop.name:tr('Поверніться в авто'),
      meters:[{label:round.cargo,value:trip.cargo.condition,low:trip.cargo.condition<round.keep}]}),
    probe:()=>trip,
    dispose(){mark.dispose()}
  }
}
export const game:Game={goals:l=>goals(rounds[l]),create,
  help:touch=>touch?tr('Джойстик веде авто. Зупиніться в колі біля адреси, і вантаж заберуть.'):tr('W A S D ведуть авто, пробіл гальмує ручником. Зупиніться в колі біля адреси, і вантаж заберуть.')}

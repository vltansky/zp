import {tr} from '../i18n.ts'
import {distance} from '../geography.ts'
import type {Point} from '../types.ts'
import {beacon} from './marks.ts'
import {Drive,goals,reach,shifts,still} from './shift.ts'
import {minibus} from './minibus.ts'
import {route} from './route.ts'
import type {Game,Run,Stage} from './types.ts'

function create(stage:Stage,level:number):Run{
  const round=shifts[level],{player:p,world}=stage,shift=new Drive(round)
  stage.weather(round.hour,round.weather)
  const van=minibus(stage,round.start,round.way)
  const mark=beacon(stage.scene,world,reach,stage.calm)
  mark.at(shift.halt!.at)
  let since=9,ticks=1,warned=false,path:Point[]|undefined
  return {
    captures:false,
    frame(dt){
      const {x,z}=p
      van.ride(dt,shift.cargo)
      const halt=shift.halt!,event=shift.frame(dt,x,z,p.drive?p.speed:9)
      if(p.drive)van.follow(dt,shift.door)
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
    dispose(){mark.dispose();van.dispose()}
  }
}
export const game:Game={goals:l=>goals(shifts[l]),create,
  help:touch=>(touch?tr('Джойстик веде маршрутку.'):tr('W A S D ведуть маршрутку, пробіл гальмує ручником.'))+tr(' Зупиняйтеся в колі біля зупинки. Гальмуйте короткими натисками: різкі гальма, повороти й удари дратують пасажирів.')}

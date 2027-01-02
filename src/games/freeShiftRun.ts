import {tr} from '../i18n.ts'
import type {Point} from '../types.ts'
import {FreeShift,circle,goals,kerbside,seats} from './freeShift.ts'
import {beacon} from './marks.ts'
import {minibus} from './minibus.ts'
import {length,route} from './route.ts'
import {reach} from './shift.ts'
import {shiftSteps} from './shiftSteps.ts'
import type {Game,Run,Stage} from './types.ts'

// The day moves on with every trip and stops late in the evening.
const hour=(trip:number)=>Math.min(21.5,8.5+(trip-1)*1.5)
function create(stage:Stage):Run{
  const {player:p,world}=stage,shift=new FreeShift()
  stage.weather(hour(1),'Clear')
  const van=minibus(stage,circle[0].at,circle[0].way),mark=beacon(stage.scene,world,reach,stage.calm)
  let since=0,ticks=1,path:Point[]|undefined
  const aim=(to:Point)=>{path=route(world,[p.x,p.z],to);since=0;ticks=1}
  const head=()=>{mark.at(shift.target);aim(shift.target)}
  const depart=()=>{head();shift.depart(path?length(path):Math.hypot(p.x-shift.target[0],p.z-shift.target[1]))}
  depart()
  return {
    captures:false,
    frame(dt){
      const {x,z}=p
      van.ride(dt,shift.riders?shift.cargo:undefined)
      const event=shift.frame(dt,x,z,p.drive?p.speed:9)
      if(p.drive)van.follow(dt,shift.door)
      const pay=shift.paid?'+'+shift.paid+tr(' грн')+' · ':''
      if(event==='walkout')return shift.result()
      if(event==='served'||event==='trip')shiftSteps.served(shift.stops,shift.trip)
      if(event==='served'){stage.toast(pay+shift.say);depart()}
      else if(event==='trip'){
        stage.toast(pay+tr('Рейс ')+shift.trip+' · '+shift.mood.name+'. '+shift.mood.note)
        stage.weather(hour(shift.trip),'Clear');depart()
      }else if(event==='let out'){stage.toast(pay+tr('«Дякую, водію! Гарної дороги»'));head()}
      else if(event==='missed'){stage.toast(shift.say);head()}
      else if(event==='wish'){
        // The search starts at the van, so it takes a fresh way.
        aim(shift.halt.at)
        shift.ask(path&&kerbside(world,path,(a,b,yaw)=>p.free(a,b,true,yaw)))
        if(shift.spot){stage.toast(shift.say);head()}
      }
      since+=dt;ticks+=dt
      if(ticks>.2){
        ticks=0
        if(since>4)aim(shift.target)
        stage.guide([x,z],path??[[x,z],shift.target])
      }
      mark.frame(dt,shift.held/shift.stay)
    },
    hud(){
      const {spot,held,halt,cargo}=shift
      const line=!p.drive?tr('Поверніться за кермо'):spot?held?tr('Висадка на вимогу'):tr('На вимогу · зупиніться в колі'):held?tr('Посадка · ')+halt.name:
        shift.late?tr('Пасажири запізнюються · ')+halt.name:tr('Далі · ')+halt.name
      return {left:shift.riders?shift.left:undefined,line,meters:[
        {label:tr('Спокій'),value:cargo.condition,low:cargo.condition<.5},
        {label:tr('Пасажири'),value:shift.riders/seats,text:String(shift.riders)},
        {label:tr('Виторг'),text:'₴'+shift.takings}]}
    },
    end:()=>shift.result(),
    probe:()=>shift,
    dispose(){mark.dispose();van.dispose()}
  }
}
export const game:Game={goals,create,
  help:touch=>(touch?tr('Джойстик веде маршрутку.'):tr('W A S D ведуть маршрутку, пробіл гальмує ручником.'))+tr(' Зміна триває, скільки захочете. До гаманця йде лише те, на що ви перевершили свою найкращу зміну.')}

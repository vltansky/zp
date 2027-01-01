import {tr} from '../i18n.ts'
import {bayMarks} from './marks.ts'
import {seat} from './drive.ts'
import {Parking,fit,goals,parked,settle,yards} from './valet.ts'
import type {Game,Run,Stage} from './types.ts'

const reach=[[.02,0],[-.02,0],[0,.02],[0,-.02]] as const
function create(stage:Stage,level:number):Run{
  const yard=yards[level],{player:p}=stage,park=new Parking(yard),{bay}=yard
  stage.weather(yard.hour,'Clear')
  seat(stage,yard.start,true)
  const marks=bayMarks(stage.scene,stage.world,bay,yard.cones)
  let down=0
  return {
    captures:false,
    frame(dt){
      const {x,z}=p
      // The impact code leaves a blocked car within a hair of what it met.
      const touch=p.drive&&reach.some(([a,b])=>!p.free(x+a,z+b))
      const event=park.frame(dt,p,p.drive?p.speed:9,touch)
      if(event==='hit')stage.toast(tr('Дотик! Сусіди все бачили'))
      if(event==='cone')stage.toast(tr('Конус лежить. Дядько вже йде'))
      if(park.down.size>down)for(const i of [...park.down].slice(down)){marks.fall(i,p.yaw,p.speed);down++}
      marks.frame(p.drive&&parked(bay,p),dt)
      stage.guide([x,z],[[x,z],[bay.x,bay.z]])
      if(event==='done'||event==='late')return park.result()
    },
    hud(){
      const f=fit(bay,p),close=Math.hypot(p.x-bay.x,p.z-bay.z)<6,deg=Math.round(Math.abs(f.angle)*180/Math.PI)
      return {left:Math.max(0,park.left),
        line:!p.drive?tr('Поверніться в авто'):parked(bay,p)?tr('Стійте рівно…'):bay.nose?tr('Заїдьте в розмітку задом'):tr('Заїдьте в розмітку'),
        meters:[{label:tr('Кут'),value:close?Math.max(0,1-Math.abs(f.angle)/.8):0,text:close?deg+'°':'–',low:deg>8},
          {label:tr('У місці'),value:parked(bay,p)?Math.min(1,.5+park.held/settle/2):close?Math.max(0,Math.min(.5,1-f.out/2)):0,low:!parked(bay,p)},
          {label:tr('Дотики'),value:park.contacts?1:0,text:String(park.contacts),low:park.contacts>0}]}
    },
    probe:()=>park,
    dispose(){marks.dispose()}
  }
}
export const game:Game={goals:l=>goals(yards[l]),create,
  help:touch=>touch?tr('Для повільного руху трохи нахиліть джойстик. Потягніть його вниз або утримуйте «Гальмо» для заднього ходу. З окремими педалями коротко натискайте «Газ», а для заднього ходу натисніть R.'):tr('W і S уперед і назад, A і D кермо, Q показує вид назад. Станьте між лініями й зупиніться на секунду.')}

import {Crane,box,goals,shifts,type CraneEvent} from './crane.ts'
import {berth,craneScene} from './craneScene.ts'
import type {Game,Run,Stage} from './types.ts'

const words:{[k in CraneEvent]?:string}={far:'Наведіть гак на вантаж',high:'Зависоко. Опустіть нижче',swing:'Гойдається! Дочекайтеся, поки заспокоїться',
  slot:'Сюди не можна. Шукайте жовту розмітку',place:'Стоїть!',bump:'Удар! Дядько Микола зняв кепку'}
function create(stage:Stage,level:number):Run{
  const shift=shifts[level],game=new Crane(shift)
  stage.weather(shift.hour,shift.weather)
  // The operator's own body waits on the bank. The camera sits in the cab.
  stage.jump({id:'game',name:'',current:'',p:[berth.x,berth.z+30],target:[berth.x,berth.z-20],note:''})
  const view=craneScene(stage.scene,game,stage.mobile)
  return {
    captures:true,
    keys:[{id:'up',label:'Підняти',text:'▲'},{id:'act',label:'Узяти або відпустити',text:'Гак'},{id:'down',label:'Опустити',text:'▼'}],
    frame(dt,input){
      const events=game.frame(dt,input)
      for(const e of events)if(words[e])stage.toast(words[e])
      view.frame(dt,stage.calm)
      if(game.finished)return game.result()
    },
    hud(){
      const swing=Math.min(1,game.sway/3),done=game.loads.filter(l=>l.state==='done').length
      const height=game.hook-(game.held?box.h:0)-game.support()
      return {left:Math.max(0,game.left),
        line:game.bulk?game.pouring?'Сиплеться…':game.bucket?'Розкрийте грейфер над трюмом':'Наберіть грейфер із купи':
          game.held?'Поставте на жовту розмітку в трюмі':'Візьміть контейнер · '+done+' з '+game.loads.length,
        meters:[{label:'Гойдання',value:swing,low:swing>.45},
          {label:'Висота',value:Math.max(0,Math.min(1,height/8)),text:height.toFixed(1).replace('.',',')+' м'},
          ...(shift.wind?[{label:'Вітер',value:Math.min(1,game.gust/.6),low:game.gust>.4}]:[]),
          ...(game.bulk?[{label:'Вантаж',value:Math.min(1,game.loaded/shift.target),text:Math.round(game.loaded)+' / '+shift.target+' т',low:game.uneven&&game.loaded>shift.target*.5}]:[])]}
    },
    look(camera,dt){view.look(camera,dt,stage.calm)},
    probe:()=>game,
    dispose(){view.dispose()}
  }
}
export const game:Game={goals:l=>goals(shifts[l]),create,
  help:touch=>touch?'Джойстик повертає кран і рухає стрілу. ▲ ▼ піднімають і опускають, «Гак» бере й відпускає.':'A і D повертають кран, W і S рухають стрілу, ↑ і ↓ піднімають і опускають, пробіл бере й відпускає.'}

import {tr} from '../i18n.ts'
import {padMenu} from '../padMenu.ts'
import {Kiosk,days,goals,menu,places,type KioskEvent} from './kiosk.ts'
import {boothPoint,kioskScene} from './kioskScene.ts'
import type {Game,Run,Stage} from './types.ts'

const words:{[k in KioskEvent]?:string}={leave:tr('Покупець не дочекався й пішов'),wrong:tr('На таці нема того, що просять'),full:tr('Таця повна'),busy:tr('Уже готується'),burn:tr('Згоріло! Приберіть з гриля'),serve:tr('Смачного!')}
const text=(e:Element,s:string)=>{if(e.textContent!==s)e.textContent=s}
const node=(tag:string,cls='')=>{const e=document.createElement(tag);if(cls)e.className=cls;return e}
const key=(b:HTMLElement,k:string)=>{const e=node('kbd');e.textContent=k;b.append(e)}

function create(stage:Stage,level:number):Run{
  const day=days[level],game=new Kiosk(day),view=kioskScene(stage.scene,stage.world,game,stage.cast)
  stage.weather(day.hour,day.weather)
  const p=boothPoint(0,2.35),to=boothPoint(0,9)
  stage.jump({id:'game',name:'',current:'',p,target:to,note:''})

  // Plain buttons carry the whole game, so a mouse, a finger, Tab, digits
  // and a pad all work the same counter.
  const panel=node('div','kiosk'),queue=node('div','guests'),counter=node('div','counter'),tray=node('ul','tray')
  queue.setAttribute('role','group');queue.setAttribute('aria-label',tr('Черга'))
  counter.setAttribute('role','group');counter.setAttribute('aria-label',tr('Прилавок'))
  tray.setAttribute('aria-label',tr('Таця'))
  const cooks=day.foods.map((f,i)=>{
    const b=node('button','cook') as HTMLButtonElement,name=node('b'),state=node('small'),bar=node('i')
    b.type='button';name.textContent=menu[f].name
    key(b,String(i+1));b.append(name,state,bar);b.onclick=()=>{game.cook(f)}
    counter.append(b)
    return {f,b,state,bar}
  })
  const guests=Array.from({length:places},(_,i)=>{
    const b=node('button','guest') as HTMLButtonElement,name=node('b'),line=node('em'),order=node('span','order'),bar=node('i')
    b.type='button'
    key(b,String(day.foods.length+i+1));b.append(name,line,order,bar);b.onclick=()=>{game.serve(i)}
    queue.append(b)
    return {b,name,line,order,bar,last:''}
  })
  panel.append(queue,tray,counter)
  let trayText='',held=0,wait=0
  const digit=(e:KeyboardEvent)=>{
    const n=/^(?:Digit|Numpad)([1-9])$/.exec(e.code)
    if(!n||e.repeat||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||(e.target as HTMLElement|null)?.matches?.('input,textarea,select'))return
    const i=+n[1]-1
    if(i<day.foods.length)cooks[i].b.click()
    else guests[i-day.foods.length]?.b.click()
  }
  addEventListener('keydown',digit)
  const paint=()=>{
    for(const {f,b,state,bar} of cooks){
      const own=game.burners.filter(x=>x.food===f),hot=own.find(x=>x.state==='burnt')??own.find(x=>x.state==='ready')??own[0]
      const d=menu[f]
      b.dataset.state=hot?.state??'idle'
      text(state,!hot?d.price+tr(' грн'):hot.state==='burnt'?tr('Згоріло, прибрати'):hot.state==='ready'?d.burns?tr('Зняти з гриля'):tr('Нема місця на таці'):own.length>1?tr('Готується ×2'):tr('Готується'))
      const v=!hot?0:hot.state==='cook'?hot.t/d.time:hot.state==='ready'&&d.burns?1-(hot.t-d.time)/d.burns:1
      bar.style.transform='scaleX('+Math.max(0,Math.min(1,v)).toFixed(3)+')'
    }
    guests.forEach((w,i)=>{
      const g=game.queue[i]
      w.b.disabled=!g
      w.b.classList.toggle('can',!!g?.order.some((f,k)=>!g.got[k]&&game.tray.includes(f)))
      const now=g?g.id+g.got.join():''
      if(now!==w.last){
        w.last=now
        text(w.name,g?.name??'');text(w.line,g?.line??'')
        w.order.replaceChildren(...(g?.order.map((f,k)=>{const o=node('span',g.got[k]?'got':'');o.textContent=menu[f].short;return o})??[]))
        w.b.setAttribute('aria-label',g?g.name+': '+g.order.map((f,k)=>menu[f].short+(g.got[k]?tr(' видано'):'')).join(', '):tr('Вільно'))
      }
      const mood=g?1-g.wait/g.patience:0
      w.bar.style.transform='scaleX('+mood.toFixed(3)+')';w.b.classList.toggle('late',mood<.35)
    })
    const now=game.tray.join()
    if(now!==trayText||!tray.childElementCount){
      trayText=now
      tray.replaceChildren(...(game.tray.length?game.tray.map((f,i)=>{
        const li=node('li'),b=node('button') as HTMLButtonElement
        b.type='button';b.textContent=menu[f].short;b.title=tr('Прибрати з таці');b.setAttribute('aria-label',menu[f].short+tr(', прибрати з таці'))
        b.onclick=()=>{game.drop(i)}
        li.append(b)
        return li
      }):[Object.assign(node('li'),{textContent:tr('Таця порожня')})]))
    }
  }
  paint()
  return {
    captures:true,panel,
    frame(dt,input){
      if(input.act){
        // Pad A presses the button it walked to. Space alone serves the queue.
        const focus=document.activeElement
        if(focus instanceof HTMLButtonElement&&panel.contains(focus)&&focus.matches(':focus-visible'))focus.click()
        else game.serve(game.nextGuest)
      }
      // Arrows, the stick or a D-pad walk the buttons with a repeat.
      const dir=Math.abs(input.x)>.5?input.x>0?1:2:Math.abs(input.y)>.5?input.y>0?3:4:0
      wait-=dt
      if(dir&&(dir!==held||wait<=0)){wait=dir===held?.17:.38;padMenu(panel,dir===1?'right':dir===2?'left':dir===3?'up':'down')}
      held=dir
      for(const e of game.frame(dt))if(words[e])stage.toast(words[e])
      paint();view.frame(dt,stage.calm)
      if(game.finished)return game.result()
    },
    hud:()=>({line:game.finished?tr('Зміну закінчено'):level===0?game.todo:tr('Лишилося покупців: ')+game.left,
      meters:[{label:tr('Обслужено'),value:game.served/day.guests,text:game.served+' / '+day.guests},{label:tr('Каса'),text:game.sales+game.tips+tr(' грн')},
        ...(game.lost?[{label:tr('Пішли'),value:1,text:String(game.lost),low:true}]:[])]}),
    look(camera){view.look(camera)},
    probe:()=>game,
    dispose(){removeEventListener('keydown',digit);view.dispose();panel.remove()}
  }
}
export const game:Game={goals:l=>goals(days[l]),create,
  help:(touch,level)=>(touch?tr('Торкніться страви, щоб приготувати, а потім покупця, щоб віддати.'):tr('Клацніть страву, щоб приготувати, а потім покупця, щоб віддати. Можна цифрами на кнопках. Пробіл обслуговує того, хто чекає найдовше.'))+(days[level].foods.includes('shawarma')?tr(' Шаурму треба вчасно зняти з гриля.'):'')}

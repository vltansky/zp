import {icon} from './controlIcons.ts'
import {tr} from './i18n.ts'

// The first minute at the wheel, one short line at a time. A line leaves when the
// player has done what it says, so nothing has to be read, closed or skipped.
export type Step='gas'|'steer'|'more'
const order:Step[]=['gas','steer','more']
// Metres to move, seconds of steering, seconds a line about the screen stays.
const moved=5,turned=.3
// Nobody has to turn on a straight avenue, and no line outstays its welcome.
const patience:Record<Step,number>={gas:Infinity,steer:9,more:9}
const praise=.6

export type Drive={drive:boolean;speed:number;steer:number}
export function lesson(changed:(step:Step|undefined)=>void){
  let step:Step|undefined,time=0,metres=0,steering=0,done=0
  function go(next:Step|undefined){
    step=next;time=metres=steering=done=0
    changed(step)
  }
  return {
    start(){go('gas')},
    stop(){if(step)go(undefined)},
    get step(){return step},
    // The keys of a finished line stay lit for a moment.
    get done(){return done>0},
    tick(dt:number,p:Drive){
      if(!step)return
      // On foot, on a bus or in the air other hints take over.
      if(!p.drive){go(undefined);return}
      if(done){
        done+=dt
        if(done>praise)go(order[order.indexOf(step)+1])
        return
      }
      const speed=Math.abs(p.speed)
      metres+=speed*dt
      if(step==='gas'){
        if(metres>=moved)done=dt
        return
      }
      if(speed>.5||step!=='steer')time+=dt
      if(speed>.5&&Math.abs(p.steer)>.2)steering+=dt
      if(step==='steer'&&steering>=turned)done=dt
      else if(time>=patience[step])go(order[order.indexOf(step)+1])
    }
  }
}

// The lesson belongs to a player's first drive. Closing the page before moving
// leaves it due for the next visit.
const storageKey='zp-lesson'
export function lessonDue(first:boolean){
  try{
    if(first)localStorage.setItem(storageKey,'1')
    return first||localStorage.getItem(storageKey)==='1'
  }catch{return first}
}
function learned(){
  try{localStorage.removeItem(storageKey)}catch{/* It never got stored. */}
}

type Input='keys'|'touch'|'pad'
const cap=(key:string,code='')=>'<kbd'+(code?' data-code="'+code+'"':'')+'>'+key+'</kbd>'
const lines:Record<Input,Record<'gas'|'steer',[picture:string,title:string,note:string]>>={
  keys:{
    gas:[cap('W','KeyW ArrowUp'),tr('Газ'),tr('S — гальмо й задній хід')],
    steer:[cap('A','KeyA ArrowLeft')+cap('D','KeyD ArrowRight'),tr('Кермо'),tr('Миша — озирнутися')]
  },
  touch:{
    gas:[icon('up'),tr('Джойстик угору'),tr('Це газ. Потягніть униз — гальмо й задній хід')],
    steer:[icon('swap'),tr('Джойстик убік'),tr('Так авто повертає')]
  },
  pad:{
    gas:[cap('RT'),tr('Газ'),tr('LT — гальмо й задній хід')],
    steer:[cap(tr('Лівий стік')),tr('Кермо'),tr('Правий стік — озирнутися')]
  }
}
/** Pedals of their own, and arrows instead of the joystick. */
export type Split=boolean|'arrows'
export function lessonHtml(step:Step,input:Input,split:Split=false){
  if(step==='more')return input==='touch'
    ?'<div>'+icon('menu')+'<b>'+tr('Сезон і час доби')+'</b></div><p>'+tr('Щоб іти пішки, зупиніться й натисніть «Вийти».')+' '+tr('Камера — кнопка внизу екрана.')+'</p>'
    :'<div class="keys">'+([['F',tr('Вийти й піти пішки')],['Z',tr('Камера: салон або ззовні')],['V',tr('Інший транспорт')],['J',tr('Перегони й завдання')],['Esc',tr('Сезон і час доби')]] as const)
      .map(([key,what])=>'<span>'+cap(key)+what+'</span>').join('')+'</div>'
  const [picture,title,note]=split&&input==='touch'&&step==='gas'
    ?[icon('up'),tr('Газ'),tr('Натисніть газ праворуч')]:
    split==='arrows'&&input==='touch'&&step==='steer'?[icon('swap'),tr('Стрілки ліворуч'),tr('Так авто повертає')]:lines[input][step]
  return '<div>'+picture+'<b>'+title+'</b></div>'+'<p>'+note+'</p>'
}

// Words only, no buttons: a click on a computer belongs to the camera while driving.
// The lesson names no destination either. Where to go is the player's choice.
export function coach(root:HTMLElement,touch:boolean,used?:(step:string)=>void){
  const box=document.createElement('div'),line=document.createElement('div')
  box.id='coach';box.hidden=true
  line.setAttribute('role','status')
  box.append(line)
  root.append(box)
  let input:Input=touch?'touch':'keys',split:Split=false
  const steps=lesson(step=>{
    document.body.classList.toggle('learning',!!step)
    document.body.dataset.lesson=step??''
    if(!step){box.hidden=true;learned();used?.('end');return}
    used?.(step)
    draw()
  })
  function draw(){
    if(!steps.step)return
    line.innerHTML=lessonHtml(steps.step,input,split)
    // Restart the entrance for every new line.
    line.style.animation='none';void line.offsetWidth;line.style.animation=''
  }
  return {
    start:steps.start,
    stop:steps.stop,
    get active(){return !!steps.step},
    frame(dt:number,p:Drive,view:{covered:boolean;pad:boolean;keys:Set<string>;split:Split}){
      if(!steps.step)return
      // Menus, the map and the photo mode stop the clock too.
      if(box.hidden!==view.covered)box.hidden=view.covered
      if(view.covered)return
      const now:Input=view.pad?'pad':touch?'touch':'keys'
      if(now!==input||split!==view.split){input=now;split=view.split;draw()}
      steps.tick(dt,p)
      box.classList.toggle('done',steps.done)
      for(const key of line.querySelectorAll<HTMLElement>('[data-code]'))
        key.classList.toggle('down',key.dataset.code!.split(' ').some(code=>view.keys.has(code)))
    }
  }
}

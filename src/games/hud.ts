import {tr} from '../i18n.ts'
import {icon} from '../controlIcons.ts'
import {keyCap} from '../cardKeys.ts'
import {clock} from './delivery.ts'
import type {Hud,Run,TouchKey} from './types.ts'

const make=<K extends keyof HTMLElementTagNameMap>(tag:K,cls='')=>{const e=document.createElement(tag);if(cls)e.className=cls;return e}
const put=(e:Element,s:string)=>{if(e.textContent!==s)e.textContent=s}

// The strip above the road. Text changes at most ten times a second and
// only where it differs, so it never competes with the frame.
export function gameHud(root:HTMLElement,run:Run,tip:string,touch:boolean,quit:()=>void,restart?:()=>void,end?:()=>void){
  const box=make('section'),top=make('div','top'),line=make('div','line'),time=make('div','clock'),leave=make('button','quit'),meters=make('div','meters')
  box.id='gameHud';box.setAttribute('aria-label',tr('Завдання'))
  line.setAttribute('role','status');time.setAttribute('role','timer')
  leave.type='button';leave.innerHTML=icon('star');leave.title=tr('Завдання (J)');leave.setAttribute('aria-label',tr('Меню завдання (J)'));leave.onclick=quit
  top.append(line,time)
  if(restart){
    const retry=make('button','quit restart')
    retry.type='button';retry.textContent=touch?'↻':'↻  Backspace'
    retry.title=tr('З початку');retry.setAttribute('aria-label',tr('З початку'))
    retry.onclick=()=>{retry.blur();restart()}
    top.append(retry)
  }
  top.append(leave);box.append(top,meters)
  if(run.end&&end){
    const stop=make('button','endShift')
    stop.type='button';stop.innerHTML=keyCap('Backspace',touch)+tr('Завершити зміну')
    stop.onclick=()=>{stop.blur();end()}
    box.append(stop)
  }
  // The distance and the arrow join the task in one strip, then go back.
  const goal=root.querySelector('#goal'),home=document.createComment('goal')
  if(goal){goal.before(home);box.prepend(goal)}
  const help=make('p');help.id='gameTip';help.textContent=tip
  const held=new Map<number,TouchKey['id']>()
  let keys:HTMLElement|undefined,pressed=false,since=1,age=0
  if(touch&&run.keys){
    keys=make('div');keys.id='gameKeys'
    for(const k of run.keys){
      const b=make('button');b.type='button';b.dataset.key=k.id;b.textContent=k.text;b.setAttribute('aria-label',k.label)
      b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);held.set(e.pointerId,k.id);if(k.id==='act')pressed=true}
      b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{held.delete(e.pointerId)}
      keys.append(b)
    }
  }
  root.append(box,...run.panel?[run.panel]:[],...keys?[keys]:[],...run.panel?[]:[help])
  // Buttons along the lower edge would lie under the tip.
  run.panel?.children[0].after(help)
  const cells:{row:HTMLElement;name:HTMLElement;value:HTMLElement}[]=[]
  const paint=(h:Hud)=>{
    put(line,h.line)
    time.hidden=h.left===undefined
    if(h.left!==undefined){put(time,clock(h.left));time.classList.toggle('low',h.left<20)}
    while(cells.length<h.meters.length){
      const row=make('div'),name=make('span'),value=make('b')
      row.append(name,value,make('i'));meters.append(row);cells.push({row,name,value})
    }
    cells.forEach(({row,name,value},i)=>{
      const m=h.meters[i]
      row.hidden=!m
      if(!m)return
      put(name,m.label);put(value,m.text??Math.round((m.value??0)*100)+' %')
      row.classList.toggle('low',!!m.low);row.classList.toggle('bare',m.value===undefined);row.style.setProperty('--v',Math.max(0,Math.min(1,m.value??0)).toFixed(3))
    })
  }
  return {
    frame(dt:number){
      since+=dt;age+=dt
      if(age>9&&!help.hidden)help.hidden=true
      if(since<.1)return
      since=0;paint(run.hud())
    },
    // Touch buttons add to the hook. Reading a press clears it.
    lift:()=>[...held.values()].reduce((s,k)=>s+(k==='up'?1:k==='down'?-1:0),0),
    act(){const p=pressed;pressed=false;return p},
    release(){held.clear();pressed=false},
    dispose(){if(goal)home.replaceWith(goal);box.remove();help.remove();keys?.remove();run.panel?.remove()}
  }
}

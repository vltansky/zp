import type {Controls} from '../control.ts'
import {closeMark} from '../cardKeys.ts'
import {tr} from '../i18n.ts'
import {leaveFair,openFair} from '../season.ts'
import {cityDay} from './mode.ts'
import {length,spot,type Side} from './plan.ts'

// Whoever comes to the embankment on an ordinary day learns that the fair is
// one key away, and whoever walks out of the fair how to get back. The card
// shows once per visit and leaves by itself.
const line=(['river','park'] as Side[]).flatMap(side=>Array.from({length:Math.floor(length[side]/15)},(_,i)=>({...spot(side,i*15+5,0),side,s:i*15+5})))
export const fairAway=(x:number,z:number)=>Math.min(...line.map(p=>Math.hypot(p.x-x,p.z-z)))
const close=45,left=260,stays=14

export function fairHint(ui:Controls,quiet:()=>boolean){
  let card:HTMLElement|undefined,seen=false,age=0,checked=0
  const key=(e:KeyboardEvent)=>{
    if(e.code!=='KeyY'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||ui.paused||e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,dialog'))return
    e.preventDefault();e.stopImmediatePropagation()
    go()
  }
  function hide(){
    window.removeEventListener('keydown',key,true)
    card?.remove();card=undefined
  }
  function go(){
    const {x,z,yaw}=ui.player
    hide()
    if(cityDay)leaveFair({x,z,yaw})
    else openFair({x,z,yaw})
  }
  function show(){
    card=document.createElement('div')
    card.id='fairHint';card.className='newsCard';card.setAttribute('role','status')
    const text=document.createElement('span'),yes=document.createElement('button'),no=document.createElement('button')
    yes.className='go';no.className='x'
    text.innerHTML=cityDay?`<small>${tr('Повернутися до звичайного міста?')}</small><b>${tr('Ярмарок позаду')}</b>`:`<small>${tr('Намети, шашлик, сцена й гірка')}</small><b>${tr('Тут буває ярмарок на День міста')}</b>`
    yes.innerHTML=(cityDay?tr('До міста'):tr('На ярмарок'))+(ui.touch?'':' <kbd>Y</kbd>')
    no.innerHTML=closeMark(ui.touch);no.setAttribute('aria-label',tr('Закрити'))
    yes.onclick=go;no.onclick=hide
    card.append(text,yes,no)
    document.getElementById('news')!.append(card)
    window.addEventListener('keydown',key,true)
    age=0
  }
  return (dt:number)=>{
    if(card){
      age+=dt
      if(age>stays||quiet())hide()
      return
    }
    if((checked+=dt)<.5)return
    checked=0
    const {x,z}=ui.player,d=fairAway(x,z)
    if(cityDay?d<close:d>left)seen=false
    if(seen||quiet()||!(cityDay?d>90&&d<left:d<close))return
    seen=true
    show()
  }
}

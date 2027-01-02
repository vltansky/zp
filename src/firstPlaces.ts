// The first tasks in the city: find your home, then your school or university, say
// whether the game got them right, and learn that I tells what is wrong anywhere.
import {closeMark,keyCap} from './cardKeys.ts'
import type {Controls} from './control.ts'
import {tr} from './i18n.ts'
import {lookSpot} from './lookSpot.ts'
import {telemetry} from './telemetry.ts'

export type Saved={step:number;off?:true;shown?:number}
const storageKey='zp-first-places',stops=['home','school'] as const
// Seconds: before the first offer, in sight, before an unanswered question or the last words leave.
const first=12,offered=45,asked=150,thanked=14,patience=30
// Somebody who let the offer pass on three visits does not want it. The task list keeps it.
const visits=3

export function parse(raw:string|null):Saved{
  try{
    const v:unknown=JSON.parse(raw??'{}')
    if(!v||typeof v!=='object')return {step:0}
    const {step,off,shown}=v as Partial<Saved>
    return {step:step===1||step===2?step:0,...off===true?{off}:{},...Number.isInteger(shown)?{shown}:{}}
  }catch{return {step:0}}
}
/** Whether the city itself offers the next task, without a visit to the task list. */
export const due=(s:Saved)=>s.step<stops.length&&!s.off&&(s.shown??0)<visits

const words={
  home:{find:tr('Знайдіть свій дім'),ask:tr('Схоже на ваш дім?'),
    // The report is a public issue with the place in it.
    note:tr('Щось не так — розкажіть. Запит публічний, тож не пишіть, що це ваш дім.')},
  school:{find:tr('Знайдіть свою школу чи університет'),ask:tr('Схоже на вашу школу чи університет?'),note:tr('Щось не так — розкажіть, що виправити.')}
} as const

// The task list shows the same tasks; it has no other tie to this card.
let entry:(()=>{title:string;note:string;use():void}|undefined)|undefined
export const firstPlacesEntry=()=>entry?.()

export function firstPlaces(ui:Pick<Controls,'touch'|'quest'|'player'>){
  let saved:Saved={step:0}
  try{saved=parse(localStorage.getItem(storageKey))}catch{/* This visit only. */}
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(saved))}catch{/* This visit only. */}}
  const params=new URLSearchParams(location.search)
  // Checks that drive the game with ?qa must not meet a card they did not ask for.
  const quiet=params.has('qa')&&!params.has('first')
  const el=(id:string)=>document.getElementById(id)!
  const news=el('news'),card=document.createElement('div')
  card.id='firstPlaces';card.className='newsCard';card.hidden=true
  card.setAttribute('role','status')
  news.append(card)
  let state:'offer'|'ask'|'done'|undefined,age=0,sight=0,wait=0,seeking=false
  const stop=()=>stops[saved.step]
  const used=(what:string)=>telemetry?.used('first-place',what)
  function draw(next:typeof state){
    state=next;sight=0
    card.hidden=!state
    document.body.classList.toggle('firstPlace',!!state)
    if(!state)return
    const w=state==='done'?undefined:words[stop()]
    const [title,note]=state==='done'
      ?[tr('Готово! Так гравці й будують це місто'),ui.touch?tr('Побачите помилку деінде — торкніться «Запросити зміни».'):tr('Побачите помилку деінде — натисніть I.')]
      :state==='ask'?[w!.ask,w!.note]:[w!.find,tr('Перші завдання')+' · '+(saved.step+1)+' / '+stops.length]
    card.innerHTML='<span><b>'+title+'</b><small>'+note+'</small></span>'+
      (state==='offer'?'<button type="button" class="go">'+keyCap('KeyY',ui.touch)+tr('Шукати')+'</button>':
        state==='ask'?'<div class="answers"><button type="button" class="go yes">'+keyCap('KeyY',ui.touch)+tr('Так, схоже')+'</button><button type="button" class="tell">'+(ui.touch?'':'<kbd>I</kbd>')+tr('Ні, розкажу')+'</button></div>':'')+
      '<button type="button" class="x" aria-label="'+tr('Закрити')+'">'+closeMark(ui.touch)+'</button>'
    card.querySelector<HTMLElement>('.x')!.onclick=close
    const go=card.querySelector<HTMLElement>('.go'),tell=card.querySelector<HTMLElement>('.tell')
    if(go)go.onclick=state==='offer'?seek:()=>answer('yes')
    // The same form, with the same key, as everywhere in the city.
    if(tell)tell.onclick=()=>el('requestHud').click()
  }
  function close(){
    if(state!=='done'){used(stop()+'-close');saved.off=true;save()}
    draw(undefined)
  }
  const search=el('search') as HTMLDialogElement,input=el('searchInput') as HTMLInputElement,hint=input.placeholder
  search.addEventListener('close',()=>{seeking=false;input.placeholder=hint})
  function seek(){
    if(saved.step>=stops.length)return
    used(stop()+'-search')
    el('openSearch').click()
    if(!search.open)return
    seeking=true
    input.placeholder=saved.step?tr('Назва або номер, наприклад школа 49'):tr('Ваша вулиця й номер будинку')
  }
  // On foot and a few steps back, facing the building. A car would stop along the road.
  ui.quest={get foot(){return seeking},arrived(target){
    if(!seeking||!target)return
    const p=ui.player,spot=lookSpot(p.world,target,[p.x,p.z],(x,z,drive,yaw)=>p.free(x,z,drive,yaw))
    if(spot){
      Object.assign(p,spot)
      p.y=p.world.ground(p.x,p.z)
      p.pitch=.02
    }
    used(stop()+'-arrived')
    draw('ask')
  }}
  function answer(how:'yes'|'report'){
    if(state!=='ask')return
    used(stop()+'-'+how)
    saved={step:saved.step+1};save()
    draw(saved.step<stops.length?'offer':'done')
  }
  window.addEventListener('zp-request-sent',()=>answer('report'))
  entry=()=>saved.step<stops.length?{title:words[stop()].find,note:tr('Перевірте, чи схоже')+' · '+(saved.step+1)+' / '+stops.length,use:seek}:undefined

  const seen=(e:Element)=>e.checkVisibility({visibilityProperty:true})
  const blocked=()=>document.hidden||!!document.querySelector('#loading,#driveStart,dialog[open],body:is(.learning,.gaming,.photograph,.clean)')
  // A race or a match the player has joined keeps its card.
  const joined=()=>[...document.querySelectorAll('#rally,.modeCard')].some(seen)
  setInterval(()=>{
    if(blocked())return
    if(!state){
      if(quiet||!due(saved)||wait<0||++age<first)return
      if(joined()||[...news.querySelectorAll('.newsCard,#events')].some(seen)&&++wait<patience)return
      wait=-1
      draw('offer')
      return
    }
    if(!seen(card))return
    if(++sight===1&&state==='offer'){used(stop()+'-offer');saved.shown=(saved.shown??0)+1;save()}
    if(sight>=(state==='offer'?offered:state==='ask'?asked:thanked))draw(undefined)
  },1000)
}

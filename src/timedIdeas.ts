import {closeMark,keyCap} from './cardKeys.ts'
import type {Controls} from './control.ts'
import {icon} from './controlIcons.ts'
import {decimal,tr} from './i18n.ts'
import type {Caller} from './map.ts'
import {players} from './playerCount.ts'
import {telemetry} from './telemetry.ts'
import type {Point} from './types.ts'

// One idea at a time for somebody who has been driving around for a while: the map,
// a game close by, a friend. Each card has one button that does it, comes once per
// browser, and never comes to a player who has found the thing alone.
type Idea='map'|'task'|'friend'
// Seconds of free play. A visit on a phone lasts about seven minutes.
export const plan:readonly (readonly [Idea,number])[]=[['map',45],['task',120],['friend',240]]
const pause=45,shown=16,patience=90
const key='zp-ideas'
/** Roads to here are worth driving. Anything farther away is a jump. */
const close=700

export const nextIdea=(seconds:number,since:number,done:ReadonlySet<string>)=>
  since<pause?undefined:plan.find(([id,after])=>!done.has(id)&&seconds>=after)?.[0]
export function nearest<T extends {p:Point}>(list:readonly T[],x:number,z:number,least=40){
  let best:{item:T;far:number}|undefined
  for(const item of list){
    const far=Math.hypot(item.p[0]-x,item.p[1]-z)
    if(far>=least&&(!best||far<best.far))best={item,far}
  }
  return best
}
const distance=(m:number)=>m<950?Math.max(50,Math.round(m/50)*50)+tr(' м'):decimal((m/1000).toFixed(1))+tr(' км')

export function timedIdeas(ui:Controls){
  const params=new URLSearchParams(location.search)
  // ?ideas=12 shows them every twelve seconds, for a look at all three.
  const fast=Number(params.get('ideas'))||0
  if(params.has('qa')&&!fast)return
  const el=(id:string)=>document.getElementById(id)!,news=el('news'),card=document.createElement('div')
  card.id='idea';card.className='newsCard';card.hidden=true
  card.setAttribute('role','status')
  news.append(card)
  const done=new Set<string>()
  if(!fast)try{for(const id of (localStorage.getItem(key)??'').split(','))if(id)done.add(id)}catch{/* This visit only. */}
  const finish=(id:Idea)=>{
    if(done.has(id))return
    done.add(id)
    if(!fast)try{localStorage.setItem(key,[...done].join())}catch{/* This visit only. */}
  }
  const used=(what:string)=>telemetry?.used('idea',what)
  const act:Record<Idea,()=>{title:string;note:string;button:string;go():void}|undefined>={
    map:()=>({title:tr('Куди далі?'),note:ui.roomSize>1?players(ui.roomSize)+tr(' у місті. Мапа покаже, де вони'):tr('На мапі все місто: місця, ігри, адреси'),
      button:tr('Мапа'),go:()=>el('openMap').click()}),
    task(){
      const {player:p,atlas}=ui,found=nearest<Caller>(atlas.callers?.()??[],p.x,p.z)
      if(!found)return
      const {item,far}=found,drive=far<close
      return {title:item.note?item.who:item.who+tr(' має завдання'),note:tr('Гра поруч · ')+distance(far),button:drive?tr('Дорога'):tr('Перенестися'),
        go(){if(drive){atlas.goal=item.p;atlas.render()}else ui.arrive?.(item.p,item.who,()=>{})}}
    },
    // The button of the list of players: the same link, the same words afterwards.
    friend:()=>el('roomFriend')?.hidden===false?{title:tr('Удвох веселіше'),note:tr('Друг відкриє посилання й опиниться поруч'),button:tr('Запросити'),go:()=>el('roomFriend').click()}:undefined
  }
  let seconds=0,since=pause,left=0,late=0
  const hide=()=>{card.hidden=true;since=0}
  function show(id:Idea){
    const idea=act[id]()
    // Nothing to offer yet, so the next idea may come first.
    if(!idea)return false
    finish(id)
    used(id+'-shown')
    card.innerHTML=icon(id==='map'?'map':id==='task'?'flag':'people')+'<span><b></b><small></small></span><button type="button" class="go">'+keyCap('KeyY',ui.touch)+idea.button+'</button>'+
      '<button type="button" class="x" aria-label="'+tr('Закрити')+'">'+closeMark(ui.touch)+'</button>'
    card.querySelector('b')!.textContent=idea.title
    card.querySelector('small')!.textContent=idea.note
    card.querySelector<HTMLElement>('.go')!.onclick=()=>{used(id+'-go');hide();idea.go()}
    card.querySelector<HTMLElement>('.x')!.onclick=()=>{used(id+'-close');hide()}
    card.hidden=false
    left=shown
    return true
  }
  const seen=(e:Element)=>e.checkVisibility({visibilityProperty:true})
  document.getElementById('roomFriend')?.addEventListener('click',()=>finish('friend'))
  setInterval(()=>{
    if(document.querySelector('#places[open]'))finish('map')
    if(document.body.classList.contains('gaming')||ui.rally?.taking)finish('task')
    if(document.hidden||ui.paused||document.querySelector('#loading,#driveStart,dialog[open],body:is(.learning,.gaming,.photograph,.clean)'))return
    seconds++
    if(!card.hidden){if(seen(card)&&--left<=0)hide();return}
    since++
    const id=fast?plan.find(([id])=>!done.has(id)&&since>=fast)?.[0]:nextIdea(seconds,since,done)
    if(!id)return
    // Whatever else the city has to say goes first, for a while.
    if(!fast&&[...news.querySelectorAll('.newsCard,#events,#gameSpotlight')].some(seen)&&++late<patience)return
    late=0
    // Without something to offer, ask again in a while.
    if(!show(id))since=pause-15
  },1000)
}

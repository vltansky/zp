import {arenaCentre} from '../arenaPlan.ts'
import {closeMark,keyCap,type CardKey} from '../cardKeys.ts'
import {icon} from '../controlIcons.ts'
import {tr} from '../i18n.ts'
import type {Player} from '../motion.ts'
import type {Atlas} from '../map.ts'
import type {Point} from '../types.ts'
import {afoot} from '../pastimes/solid.ts'
import {matchWay} from '../matchday/attendance.ts'
import {atArena,arenaLocal,hasArena,matchDestination,matchStatus,onNorthStand,type MatchSpot} from '../matchday/guide.ts'
import {matchdayForced,matchWindow} from '../matchday/schedule.ts'
import {telemetry} from '../telemetry.ts'

export interface MatchHost{
  player:Player
  touch:boolean
  atlas:Atlas
  toast(s:string,ms?:number):void
  arrive?:(p:Point,label:string,then:()=>void,face?:Point)=>void
  pastimes?:{balls?:Map<string,{x:number;z:number}>}
  overlook?:{dialog:HTMLDialogElement;leave():void}
}
// Seconds the card stays over the city map, once per match.
const reading=12
const put=(e:Element,s:string)=>{if(e.textContent!==s)e.textContent=s}
const hide=(e:HTMLElement,h:boolean)=>{if(e.hidden!==h)e.hidden=h}
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]!))
function button(text:string,cls:string,click:()=>void){
  const b=document.createElement('button')
  b.type='button';b.className=cls;b.textContent=text;b.onclick=click
  return b
}
function card(id:string){
  const e=document.createElement('section')
  e.id=id;e.className='matchGuide';e.hidden=true
  e.innerHTML='<header>'+icon('ball')+'<div><small></small><b></b></div></header><div class="text"></div><div class="actions"></div>'
  e.setAttribute('aria-label',tr('Матч на Славутич-Арені'))
  return {e,status:e.querySelector('small')!,title:e.querySelector('b')!,text:e.querySelector<HTMLElement>('.text')!,actions:e.querySelector<HTMLElement>('.actions')!}
}

export function matchClock(now=Date.now()){
  if(!matchdayForced)return matchStatus(now,false)
  const hook=(window as unknown as {matchday?:{match():{minute:number;half:number;phase:string}}}).matchday
  if(!hook)return matchStatus(now,true)
  const m=hook.match(),per=390/45
  const seconds=m.phase==='fulltime'?826.5:m.phase==='halftime'?390:m.half===1?430+(m.minute-45)*per:m.minute*per
  return matchStatus(now,true,seconds)
}

export function matchGuide(ui:MatchHost){
  const p=ui.player
  const noop={go(_spot:MatchSpot,_from:'notice'|'marker'|'arrival'){},frame(_dt:number,_free:boolean){}}
  if(!hasArena(p.world.city))return noop
  const map=card('matchMap'),over=card('matchOverlook'),arrival=card('matchArrival')
  arrival.e.setAttribute('role','region')
  let left=0,seen=-1,inside=false,activeKey=-1,collapsed=false,pending=false,tick=0

  function showArrival(){
    left=28;collapsed=false
    renderArrival()
  }
  const chip=button(tr('Про матч'),'newsChip',showArrival)
  chip.insertAdjacentHTML('beforeend',keyCap('KeyB',ui.touch))
  chip.id='matchGuideChip';chip.hidden=true
  const places=document.getElementById('places') as HTMLDialogElement|null
  const finds=document.getElementById('finds') as HTMLDialogElement|null

  function closeExtraMaps(){
    if(finds?.open)finds.close()
    if(ui.overlook?.dialog.open)ui.overlook.leave()
  }
  function route(){
    matchWay('marker')
    ui.atlas.goal=matchDestination('stand').p
    if(places?.open)places.close()
    closeExtraMaps()
    ui.atlas.render()
    ui.toast(tr('Дорога на мапі'))
  }
  function go(spot:MatchSpot,from:'notice'|'marker'|'arrival'){
    if(pending)return
    const ball=ui.pastimes?.balls?.get('arena')
    const d=matchDestination(spot,ball)
    if(from!=='arrival')matchWay(from)
    if(!ui.arrive){ui.atlas.goal=d.p;ui.atlas.render();return}
    pending=true
    closeExtraMaps()
    ui.toast(tr('Переносимо на Славутич-Арену…'),2000)
    ui.arrive(d.p,tr('Славутич-Арена'),()=>{
      pending=false
      activeKey=seen=matchWindow().hourKey
      inside=true
      showArrival()
    },d.face)
    // A failed or cancelled trip leaves the player where they were.
    window.setTimeout(()=>{pending=false},4000)
  }
  const dismiss=button('','dismiss',()=>{left=0;collapsed=true;hide(arrival.e,true);hide(chip,false)})
  dismiss.innerHTML=closeMark(ui.touch)
  dismiss.setAttribute('aria-label',tr('Закрити'))
  arrival.e.querySelector('header')!.append(dismiss)

  // The card over the city map leaves by itself. Closed or timed out, it waits for the next match.
  let offered=-1,rest=0,clock=0,closed=-1
  const used=(step:string)=>telemetry?.used('match-map',step)
  const bar=document.createElement('i'),count=document.createElement('span')
  for(const c of [map,over]){
    put(c.title,tr('Шахтар – Таврія · Славутич-Арена'))
    const keys=c===over
    const act=(text:string,cls:string,step:string,key:CardKey,run:()=>void)=>{
      const b=button(text,cls,()=>{if(keys){used(step);rest=0}run()})
      if(keys)b.insertAdjacentHTML('beforeend',keyCap(key,ui.touch))
      return b
    }
    c.actions.append(
      act(tr('На трибуну'),'primary','stand','Digit1',()=>go('stand','marker')),
      act(tr('До м’яча'),'','ball','Digit2',()=>go('pitch','marker')),
      act(tr('Показати дорогу'),'','way','Digit3',route))
    const x=button('','dismiss',()=>{
      if(keys){used('close');rest=0}else closed=matchWindow().hourKey
      maps()
    })
    x.innerHTML=keys?closeMark(ui.touch):'<span aria-hidden="true">×</span>'
    x.setAttribute('aria-label',tr('Закрити'))
    c.e.querySelector('header')!.append(x)
  }
  // The list has a search field, so only the card over the map takes keys.
  const note=document.createElement('p')
  note.textContent=tr('Одразу на північну трибуну до уболівальників, до м’яча на поле або своїм ходом за позначкою на мапі.')
  map.text.append(note)
  over.text.remove()
  bar.className='countdown';count.className='count';count.setAttribute('aria-hidden','true')
  over.e.querySelector('header .dismiss')!.before(count)
  over.e.append(bar)
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||!ui.overlook?.dialog.open||!over.e.checkVisibility({visibilityProperty:true}))return
    const b=over.e.querySelector('kbd[data-press="'+e.code+'"]')?.closest('button')
    if(!b)return
    e.preventDefault();e.stopImmediatePropagation()
    b.click()
  },true)
  places?.querySelector('aside > header')?.after(map.e)
  ui.overlook?.dialog.append(over.e)
  ;(document.getElementById('news')??document.getElementById('ui')??document.body).append(arrival.e,chip)

  const selected=()=>ui.atlas.selection?.id==='poi/find/slavutych'
  function countDown(active:boolean){
    const now=performance.now(),step=Math.min(.6,(now-clock)/1000),hour=matchWindow().hourKey
    clock=now
    if(!ui.overlook?.dialog.open)return
    if(active&&offered!==hour){offered=hour;rest=reading;used('shown')}
    // Nobody loses the card while pointing at it.
    else if(rest>0&&!over.e.hidden&&over.e.checkVisibility()&&!over.e.matches(':hover,:focus-within')){
      rest=Math.max(0,rest-step)
      if(!rest)used('timeout')
    }
    hide(over.e,!active||rest<=0)
    put(count,String(Math.ceil(rest)))
    bar.style.transform='scaleX('+rest/reading+')'
  }
  function maps(){
    const active=matchWindow().state!=='idle'
    hide(map.e,!!places?.classList.contains('pickSpawn')||!(active&&closed!==matchWindow().hourKey)&&!selected())
    countDown(active)
    put(map.status,matchClock());put(over.status,matchClock())
    map.e.classList.toggle('selected',selected())
  }
  places?.addEventListener('pointerup',()=>queueMicrotask(maps))
  places?.addEventListener('click',()=>queueMicrotask(maps))

  const toStand=button(tr('На трибуну'),'primary',()=>go('stand','arrival'))
  const toBall=button(tr('До м’яча'),'',()=>go('pitch','arrival'))
  toStand.insertAdjacentHTML('beforeend',keyCap('KeyY',ui.touch))
  toBall.insertAdjacentHTML('beforeend',keyCap('KeyB',ui.touch))
  arrival.actions.append(toStand,toBall)

  function renderArrival(){
    const w=matchWindow()
    put(arrival.status,matchClock())
    const lines:string[]=[]
    const stand=onNorthStand(p)
    const [u,v]=arenaLocal(p.x,p.z)
    const pitch=Math.abs(u)<34&&Math.abs(v)<54&&afoot(p)
    if(pitch){
      put(arrival.title,tr('Пограйте у футбол'))
      lines.push(tr('У вас окремий м’яч: спочатку він лежить у центрі поля. Можна грати самому або з друзями.'))
      lines.push(ui.touch?
        tr('Ведіть м’яч джойстиком і поверніться в потрібний бік. Затисніть «Ударити м’яч» і відпустіть: що довше тримаєте, то сильніший удар.'):
        tr('WASD — вести м’яч, миша — напрямок удару. Затисніть E і відпустіть: що довше тримаєте, то сильніший удар.'))
    }else if(stand){
      put(arrival.title,tr('Ви на північній трибуні'))
      lines.push(tr('Дивіться повтор Суперкубка 2010 між «Шахтарем» і «Таврією». У цій грі ви вболівальник.'))
      lines.push(ui.touch?
        tr('Джойстик — рух, правий палець — огляд. Кнопка прапора на екрані піднімає або опускає прапор.'):
        tr('WASD — рух, миша — огляд. E — підняти або опустити прапор.'))
      lines.push(tr('Хочете самі бити по м’ячу — перейдіть до свого м’яча на полі.'))
    }else{
      put(arrival.title,tr('Славутич-Арена'))
      lines.push(w.state==='soon'?
        tr('Матч скоро почнеться. Дивіться його з північної трибуни: туди ведуть сходи від доріжки біля поля.'):
        tr('Дивіться Суперкубок з північної трибуни: туди ведуть сходи від доріжки біля поля.'))
      if(!afoot(p))lines.push(ui.touch?
        tr('Зупиніться й натисніть «Вийти», або одразу перейдіть на трибуну чи до м’яча кнопками нижче.'):
        tr('Натисніть F, щоб вийти з авто, або одразу перейдіть на трибуну чи до м’яча кнопками нижче.'))
      else lines.push(ui.touch?
        tr('Джойстик — рух. Щоб грати самому, підійдіть до окремого м’яча в центрі поля й затисніть «Ударити м’яч».'):
        tr('WASD — рух. Щоб грати самому, підійдіть до окремого м’яча в центрі поля, затисніть і відпустіть E.'))
    }
    const html=lines.map(l=>'<p>'+esc(l)+'</p>').join('')
    if(arrival.text.innerHTML!==html)arrival.text.innerHTML=html
    hide(toStand,stand);hide(toBall,pitch)
    hide(arrival.actions,!!toStand.hidden&&!!toBall.hidden)
  }

  function frame(dt:number,free:boolean){
    tick-=dt
    if(tick>0){
      if(!free){hide(arrival.e,true);hide(chip,true)}
      else if(left>0)left=Math.max(0,left-dt)
      return
    }
    tick=.2
    const w=matchWindow(),active=w.state!=='idle'
    const here=atArena(p.x,p.z)&&!p.inClub&&!p.room
    if(activeKey!==w.hourKey){
      activeKey=w.hourKey
      left=0;collapsed=false;inside=false
    }
    if(!active){
      left=0;collapsed=false;inside=false
      hide(arrival.e,true);hide(chip,true)
      return
    }
    if(here&&!inside&&free){
      inside=true
      if(seen!==w.hourKey){seen=w.hourKey;showArrival()}
      else if(left<=0)collapsed=true
    }else if(!here){
      if(!inside||Math.hypot(p.x-arenaCentre[0],p.z-arenaCentre[1])>125){
        inside=false;left=0;collapsed=false
      }
    }
    if(free&&left>0)left=Math.max(0,left-dt)
    if(!left&&inside)collapsed=true
    if(left>0)renderArrival()
    hide(arrival.e,!free||!inside||left<=0)
    hide(chip,!free||!inside||!collapsed||left>0)
  }
  maps()
  window.setInterval(()=>{if(places?.open||ui.overlook?.dialog.open)maps()},250)
  for(const d of [places,ui.overlook?.dialog])if(d)
    new MutationObserver(()=>{if(d.open)maps()}).observe(d,{attributes:true,attributeFilter:['open']})
  return {go,frame}
}
import {matchWay} from '../matchday/attendance.ts'
import {atArena} from '../matchday/guide.ts'
import {matchClock} from './matchGuide.ts'
import {closeMark,keyCap,plainKey} from '../cardKeys.ts'
import {icon} from '../controlIcons.ts'
import {tr} from '../i18n.ts'
import {metres} from '../navigation.ts'
import {telemetry} from '../telemetry.ts'
import type {Point} from '../types.ts'
import {called} from './joint.ts'
import {countdown,due,teller,type Happening} from './happening.ts'

interface Host{
  root:HTMLElement
  touch:boolean
  here():Point
  /** What starts by the clock, and all that is worth a line in the list. */
  timed():Happening[]
  list():Happening[]
  say(text:string):void
  lead(h:Happening):void
  /** One tap from the match notice straight to the supporters' stand. */
  join?(h:Happening):void
  /** True if the event has a page of its own. */
  open(h:Happening):boolean
}
const every=.25,listed=25

// Five minutes before the start a card offers the way. It then shrinks to a
// timer, and the timer opens the list of everything going on.
export function eventCard(host:Host){
  const box=document.createElement('div'),timer=document.createElement('button'),panel=document.createElement('div')
  const what=document.createElement('button'),go=document.createElement('button'),no=document.createElement('button')
  box.id='event';box.className='newsCard'
  timer.id='eventTimer';timer.className='newsChip'
  panel.id='events';panel.setAttribute('aria-label',tr('Зараз у місті'))
  for(const b of [what,go,no,timer])b.type='button'
  const key=host.touch?'':'<kbd>Y</kbd>'
  what.className='what';go.className='go';no.className='x'
  what.innerHTML='<i></i><span><small></small><b></b></span>'
  go.innerHTML=key+tr('Дорога')
  no.innerHTML=closeMark(host.touch);no.setAttribute('aria-label',tr('Закрити'))
  timer.innerHTML='<i></i><span></span><small></small>'+key
  const how=document.createElement('div'),route=document.createElement('button'),routeText=document.createElement('span')
  how.className='matchHow';how.hidden=true;route.type='button'
  routeText.textContent=host.touch?tr('Славутич-Арена є й на мапі — торкніться мінімапи'):tr('Славутич-Арена є й на мапі місць: Shift+M')
  route.innerHTML=tr('Показати дорогу')+keyCap('KeyB',host.touch)
  how.append(routeText,route)
  box.append(what,go,no,how)
  const direct=(h:Happening)=>h.id==='match'&&!!host.join
  let buttonMode:boolean|undefined
  box.hidden=timer.hidden=panel.hidden=true
  host.root.append(box,timer,panel)
  const part=(e:HTMLElement,s:string)=>e.querySelector<HTMLElement>(s)!
  const put=(e:HTMLElement,text:string)=>{if(e.textContent!==text)e.textContent=text}
  const hide=(e:HTMLElement,on:boolean)=>{if(e.hidden!==on)e.hidden=on}
  const tell=teller()
  let since=0,now:Happening|undefined,rows:Happening[]=[],left=0,painted=''
  const gap=(h:Happening)=>{const [x,z]=host.here();return Math.hypot(h.p[0]-x,h.p[1]-z)}
  const far=(h:Happening)=>gap(h)<h.near?tr('ви на місці'):metres(gap(h))
  function lead(h:Happening){
    telemetry?.used('event','way-'+h.id)
    if(h.id==='match')matchWay('notice')
    host.lead(h)
  }
  function choose(h:Happening){
    if(!direct(h)){lead(h);return}
    telemetry?.used('event','go-'+h.id)
    host.join!(h)
  }
  route.onclick=()=>{if(now){lead(now);tell.shrink();since=every}}
  function shut(){left=0;hide(panel,true)}
  function open(){
    rows=host.list().slice(0,4)
    if(!rows.length)return shut()
    telemetry?.used('event','list')
    const at=Date.now()
    panel.replaceChildren(...rows.map((h,i)=>{
      const b=document.createElement('button')
      b.type='button'
      b.innerHTML=icon(h.icon)+'<span><b></b><small></small></span><em></em>'+(host.touch?'':'<kbd>'+(i+1)+'</kbd>')
      part(b,'b').textContent=h.title
      part(b,'span small').textContent=h.note
      part(b,'em').innerHTML='<span>'+(h.id==='match'&&h.live?matchClock(at):h.at!==undefined&&!h.live?tr('за ')+countdown(h.at-at):tr('зараз'))+'</span><small>'+far(h)+'</small>'
      if(direct(h))part(b,'span small').textContent=h.note+' · '+tr('натисніть, щоб перейти на трибуну')
      b.onclick=()=>{shut();choose(h)}
      return b
    }))
    left=listed
    hide(panel,false);hide(timer,true)
  }
  what.onclick=()=>{if(now&&!host.open(now)){tell.shrink();since=every;open()}}
  go.onclick=()=>{if(now){choose(now);tell.shrink();since=every}}
  no.onclick=()=>{if(now)telemetry?.used('event','close-'+now.id);tell.close();since=every}
  timer.onclick=open
  const seen=(e:HTMLElement)=>!e.hidden&&e.checkVisibility({visibilityProperty:true})
  window.addEventListener('keydown',e=>{
    if(!plainKey(e))return
    const pick=!panel.hidden&&/^(?:Digit|Numpad)([1-4])$/.exec(e.code)
    if(pick&&rows[+pick[1]-1]&&seen(panel))panel.querySelectorAll('button')[+pick[1]-1].click()
    else if(!panel.hidden&&(e.code==='Escape'||e.code==='KeyY'))shut()
    else if(e.code!=='KeyY')return
    else if(seen(box))go.click()
    // The timer stays for minutes, so an action at hand keeps its key.
    else if(seen(timer)&&!document.querySelector('#action>:is(#ride,#sit,#alternate):not([hidden])'))open()
    else return
    e.preventDefault();e.stopImmediatePropagation()
  },true)
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!host.root.contains(e.target as Node))shut()},true)
  function paint(h:Happening,note:string){
    if(painted!==h.id+h.at+h.live){
      painted=h.id+h.at+h.live
      for(const e of [what,timer])part(e,'i').innerHTML=icon(h.icon)
      put(part(what,'b'),h.title)
    }
    put(part(what,'small'),note)
    const one=direct(h)
    if(buttonMode!==one){
      buttonMode=one
      go.innerHTML=key+(one?tr('На трибуну'):tr('Дорога'))
      box.classList.toggle('matchEvent',one)
      hide(how,!one)
    }
  }
  return {
    frame(dt:number,free:boolean){
      since+=dt
      if(since<every)return
      const step=since
      since=0
      // A task or a page has the screen. What was not told yet waits for its end.
      if(!free){hide(box,true);hide(timer,true);shut();return}
      const time=Date.now(),all=host.timed()
      // A late visitor can join throughout the match, until they reach the stadium.
      const begun=all.find(h=>h.live&&(h.id==='match'?!atArena(...host.here()):time-h.at!<90_000&&gap(h)>h.near))
      const next=due(all,time,called,host.here())
      now=next[0]??begun
      const {stage,fresh}=tell.step(step,now?.at)
      if(left&&!(left=Math.max(0,left-step)))shut()
      const listing=!panel.hidden
      hide(box,stage!=='card'||listing)
      hide(timer,stage!=='timer'||!!now?.live&&(now.id!=='match'||atArena(...host.here()))||listing)
      if(!now||stage==='none')return
      const wait=countdown(now.at!-time),more=next.length-1
      const note=now.id==='match'?matchClock(time)+' · '+far(now):now.live?tr('Матч почався')+' · '+far(now):now.short+' '+tr('за ')+wait+' · '+far(now)+(more>0?' · '+tr('ще ')+more:'')
      if(fresh){telemetry?.used('event','card-'+now.id);host.say(now.note+': '+now.title)}
      paint(now,note)
      put(part(timer,'span'),now.id==='match'?now.short+' · '+matchClock(time):now.short+' '+wait)
      put(part(timer,'small'),far(now))
    }
  }
}

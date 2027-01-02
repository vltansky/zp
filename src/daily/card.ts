import {closeMark,keyCap} from '../cardKeys.ts'
import {icon} from '../controlIcons.ts'
import {esc,money} from '../games/text.ts'
import {tr} from '../i18n.ts'
import {activeSeconds} from '../playRewards.ts'
import {telemetry} from '../telemetry.ts'
import {savedStreak} from './book.ts'
import {kyivDay,payOf} from './calendar.ts'
import {taskOf} from './tasks.ts'

export interface Shown{day:number;times:number;off?:true}
const storageKey='zp-daily-card',mostShown=3,stays=30,returning=15,newcomer=90
export function parseShown(raw:string|null,day:number):Shown{
  try{
    const v=JSON.parse(raw??'') as Partial<Shown>|null
    if(v?.day===day&&Number.isInteger(v.times))return {day,times:v.times!,...v.off===true?{off:true}:{}}
  }catch{/* Nothing saved, or edited by hand. */}
  return {day,times:0}
}
export const cardDue=(s:Shown,done:boolean)=>!done&&!s.off&&s.times<mostShown

// The city offers the task of the day by itself, once a visit, when nothing else
// speaks. The task list keeps it for whoever closes the card.
export function dailyCard(touch:boolean,free:()=>boolean,open:()=>void){
  const day=kyivDay()
  let saved=parseShown(null,day)
  try{
    saved=parseShown(localStorage.getItem(storageKey),day)
  }catch{/* This visit only. */}
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(saved))}catch{/* This visit only. */}}
  const streak=savedStreak()
  if(!cardDue(saved,streak.done))return
  // Somebody new first looks around and learns to drive.
  const fresh=activeSeconds()<600
  const news=document.getElementById('news')!,card=document.createElement('div'),task=taskOf(day)
  card.id='dailyCard';card.className='newsCard';card.hidden=true
  card.innerHTML=icon('star')+'<span><small>'+tr('Завдання дня')+' · '+money(payOf(streak.count+1))+(streak.count?' · '+tr('день ')+(streak.count+1):'')+'</small><b>'+esc(task.title)+'</b></span>'+
    '<button type="button" class="go">'+keyCap('KeyY',touch)+tr('Почати')+'</button><button type="button" class="x" aria-label="'+tr('Закрити')+'">'+closeMark(touch)+'</button>'
  news.append(card)
  const seen=(e:Element)=>e.checkVisibility({visibilityProperty:true})
  const quiet=()=>!document.hidden&&free()&&!document.querySelector('#loading,#driveStart,dialog[open],body:is(.learning,.gaming,.photograph,.clean,.firstPlace)')
  const alone=()=>![...news.querySelectorAll('.newsCard,.matchGuide,#events,#gameSpotlight,#found,#rally')].some(e=>e!==card&&seen(e))
  // By the clock: on a slow phone the timer comes late.
  let age=0,sight=0,last=performance.now()
  const end=()=>{clearInterval(timer);card.remove()}
  card.querySelector<HTMLElement>('.go')!.onclick=()=>{telemetry?.used('daily','card-go');end();open()}
  card.querySelector<HTMLElement>('.x')!.onclick=()=>{telemetry?.used('daily','card-close');saved.off=true;save();end()}
  const timer=setInterval(()=>{
    const now=performance.now(),past=Math.min(5,(now-last)/1000)
    last=now
    // The task may have been found in the list meanwhile.
    if(!quiet())return
    if(card.hidden){
      if((age+=past)<(fresh?newcomer:returning)||!alone())return
      if(savedStreak().done){end();return}
      card.hidden=false
      return
    }
    if(!seen(card))return
    if(!sight){telemetry?.used('daily','card');saved.times++;save()}
    if((sight+=past)>=stays)end()
  },1000)
}

// «Your change is in the game»: a card for a player whose change from ChatGPT was merged and published.
import {changesInbox} from './aiAssistants.ts'
import {travel} from './addressPanel.ts'
import {closeMark,keyCap} from './cardKeys.ts'
import type {Controls} from './control.ts'
import {tr} from './i18n.ts'
import {markSeen,savedChanges,type MyChange} from './myChanges.ts'
import {telemetry} from './telemetry.ts'
import type {Place} from './types.ts'

// Other cards may cover this one. It counts as told after `read` seconds in sight and leaves after `stay`.
const first=8000,every=600000,read=4,stay=40,askFor=60*86400000

/** Which of these changes are live, by receipt, with the time. */
async function accepted(receipts:string[],origin:string):Promise<Map<string,number>>{
  const reply=await fetch(origin+'/mine',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({receipts}),signal:AbortSignal.timeout(10000)})
  const {live}=await reply.json() as {live?:{r:string,at:number}[]}
  return new Map(live?.map(l=>[l.r,l.at]))
}

export function changeAccepted(ui:Pick<Controls,'touch'|'nick'|'player'|'toast'|'mode'>,jump:(p:Place)=>void){
  const server=new URLSearchParams(location.search).get('changes')??changesInbox
  const opened=Date.now(),told=new Set<string>()
  const card=document.createElement('div')
  card.id='changeLive';card.className='newsCard';card.hidden=true
  card.setAttribute('role','status')
  card.innerHTML=`<span><b></b><small></small></span><button type="button" class="go">${keyCap('KeyY',ui.touch)}${tr('Показати')}</button><button type="button" class="x" aria-label="${tr('Закрити')}">${closeMark(ui.touch)}</button>`
  const [show,close]=card.querySelectorAll('button')
  let now:MyChange|undefined,sight=0,fresh=false,waiting:[MyChange,number][]=[]
  function next(){
    const row=waiting.shift()
    now=row?.[0];sight=0
    card.hidden=!row
    if(!row)return
    // This page was opened before the change was published, so there is nothing to look at yet.
    fresh=row[1]>opened
    told.add(now!.r)
    card.querySelector('b')!.textContent=tr('Дякуємо')+(ui.nick?', '+ui.nick:'')+'! '+(fresh?tr('Вашу зміну прийнято. Побачите її, коли відкриєте гру знову.'):tr('Ваша зміна вже в грі.'))
    card.querySelector('small')!.textContent=now!.t
    show.hidden=fresh||!now!.p
  }
  function saw(){
    telemetry?.used('ai',fresh?'accepted':'live')
    if(!fresh)markSeen(now!.r)
  }
  setInterval(()=>{
    if(!now||document.hidden||!card.checkVisibility({visibilityProperty:true}))return
    if(++sight===read)saw()
    else if(sight>=stay)next()
  },1000)
  const answer=()=>{if(sight<read)saw()}
  close.onclick=()=>{answer();next()}
  show.onclick=()=>{
    const hit={label:now!.t,detail:'',target:now!.p!}
    answer()
    telemetry?.used('ai','show')
    next()
    if(travel(ui.player,jump,hit)??travel(ui.player,jump,hit,false))ui.mode()
    else ui.toast(tr('Немає вільного місця поруч'))
  }
  async function look(){
    if(document.hidden||now)return
    const mine=savedChanges().filter(c=>!c.seen&&!told.has(c.r)&&Date.now()-c.at<askFor)
    if(!mine.length)return
    try{
      const live=await accepted(mine.map(c=>c.r),server)
      waiting=mine.flatMap(c=>live.has(c.r)?[[c,live.get(c.r)!]]:[])
      if(waiting.length&&!now)next()
    }catch{/* The next round asks again. */}
  }
  document.getElementById('news')!.append(card)
  setTimeout(()=>void look(),first)
  setInterval(()=>void look(),every)
}

import {english,placeName,tr} from '../i18n.ts'
import {icon} from '../controlIcons.ts'
import {gameUrl} from '../gameUrl.ts'
import {telemetry} from '../telemetry.ts'
import type {Player} from '../motion.ts'
import type {Point} from '../types.ts'
import type {Atlas,Sight} from '../map.ts'
import {apart,meetLink,most,outing,phase,quarter,readMeet,type Meet} from './meet.ts'

interface Host{
  player:Player
  atlas:Atlas
  touch:boolean
  city?:number
  toast(s:string,ms?:number):void
  arrive?:(p:Point,label:string,then:()=>void)=>void
}
type Page=(title:string,eyebrow:string,body:string,back?:()=>void)=>void
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')
const locale=english?'en-GB':'uk-UA'
const hour=(at:number,timeZone?:string)=>new Date(at).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit',timeZone})
const date=(at:number,timeZone?:string)=>new Date(at).toLocaleDateString(locale,{day:'numeric',month:'long',timeZone})
// The value a datetime field expects, in the player's own zone.
const local=(at:number)=>new Date(at-new Date(at).getTimezoneOffset()*60_000).toISOString().slice(0,16)

// Friends agree on a place, an hour and up to five stops, and send a link. It
// leads to the sender's server, so whoever comes is simply there.
export function invites(ui:Host,dlg:HTMLDialogElement,page:Page,sights:()=>readonly Sight[]){
  const {world}=ui.player,walk=outing()
  let draft:Point[]=[],plan:Meet|undefined,told=false,since=0
  function label(p:Point){
    let best:string|undefined,far=70
    for(const s of [...sights(),...ui.atlas.city.places]){
      const d=Math.hypot(s.p[0]-p[0],s.p[1]-p[1])
      if(d<far){far=d;best=placeName(s.name)}
    }
    return best??placeName(world.street(...p,true,true).edge?.r.name||'Точка на мапі')
  }
  const when=(at:number)=>(new Date(at).toDateString()===new Date().toDateString()?tr('Сьогодні'):date(at))+tr(' о ')+hour(at)
  function set(meet:Meet){
    plan=meet;told=phase(meet.at,Date.now())!=='ahead'
    walk.start(meet.stops,ui.atlas)
    dlg.close();ui.atlas.render()
  }
  const steps=(stops:readonly Point[],drop=false)=>'<ol class="stops">'+stops.map((p,i)=>'<li><b>'+(i+1)+'</b><span>'+esc(label(p))+'</span>'+
    (drop?'<button type="button" data-drop="'+i+'" aria-label="'+tr('Прибрати зупинку')+' '+(i+1)+'">'+icon('close')+'</button>':'')+'</li>').join('')+'</ol>'

  function compose(){
    const shares=ui.touch&&typeof navigator.share==='function'
    const now=Date.now(),choices=[...new Set([15,30,60].map(m=>quarter(now,m)))]
    page(tr('Запросити друзів'),tr('Зустріч або прогулянка'),
      '<p>'+tr('Надішліть посилання. Гра відкриється з дорогою до цього місця, а в місті ви побачите одне одного.')+'</p>'+steps(draft,true)+
      (draft.length<most?'<div class="acts"><button type="button" class="more">'+icon('plus')+tr('Додати зупинку')+'</button></div>':'')+
      '<div class="when"><label>'+tr('Коли')+'<select><option value="">'+tr('Будь-коли')+'</option>'+choices.map(at=>'<option value="'+at+'">'+when(at)+'</option>').join('')+'<option value="own">'+tr('Інший час')+'</option></select></label>'+
      '<label hidden>'+tr('Дата й час')+'<input type="datetime-local" min="'+local(now)+'" max="'+local(now+30*864e5)+'" value="'+local(quarter(now,60))+'"></label></div>'+
      '<input class="link" readonly aria-label="'+tr('Посилання')+'"><p class="source" role="status"></p>'+
      '<div class="acts"><button type="button" class="send">'+icon('share')+(shares?tr('Надіслати'):tr('Скопіювати запрошення'))+'</button><button type="button" class="way">'+icon('turn')+tr('Показати дорогу')+'</button></div>')
    const q=<T extends HTMLElement>(s:string)=>dlg.querySelector<T>(s)!
    const select=q<HTMLSelectElement>('select'),own=q<HTMLInputElement>('[type=datetime-local]'),field=q<HTMLInputElement>('.link'),said=q('[role=status]')
    const meet=():Meet=>{
      const at=select.value==='own'?new Date(own.value).getTime():Number(select.value)
      return at?{stops:draft,at}:{stops:draft}
    }
    const fresh=()=>{own.parentElement!.hidden=select.value!=='own';field.value=meetLink(gameUrl,meet(),ui.city);said.textContent=''}
    select.onchange=own.oninput=fresh
    field.onfocus=()=>field.select()
    fresh()
    for(const b of dlg.querySelectorAll<HTMLButtonElement>('[data-drop]'))b.onclick=()=>{draft.splice(Number(b.dataset.drop),1);offer();if(draft.length)compose();else dlg.close()}
    const more=dlg.querySelector<HTMLButtonElement>('.more')
    if(more)more.onclick=()=>{dlg.close();ui.toast(tr('Виберіть на мапі наступну зупинку'));offer()}
    q('.way').onclick=()=>{const m=meet();draft=[];offer();set(m)}
    q('.send').onclick=async()=>{
      const m=meet(),names=m.stops.map(label).join(' → ')
      // Friends may live in other zones. The game shows each of them their own hour.
      const text=tr('Зустріньмося в 3D-Запоріжжі')+': '+names+(m.at?', '+date(m.at,'Europe/Kyiv')+tr(' о ')+hour(m.at,'Europe/Kyiv')+tr(' за Києвом'):'')
      telemetry?.used('meet',m.stops.length>1?'route':'place')
      try{
        if(shares)await navigator.share({text,url:field.value})
        else{
          await navigator.clipboard.writeText(text+'\n'+field.value)
          said.textContent=tr('Скопійовано. Вставте в чат друзям.')
        }
      }catch(error){
        if((error as Error)?.name==='AbortError')return
        field.focus();field.select()
        said.textContent=tr('Скопіюйте посилання з поля вручну.')
      }
    }
  }
  // The map's button starts a meeting or adds a stop to the one being planned.
  function offer(){
    const b=document.getElementById('meetHere')
    if(b)b.innerHTML=icon('people')+(draft.length?tr('Додати зупинку')+' '+(draft.length+1):tr('Запросити друзів сюди'))
  }
  function add(p:Point){
    if(draft.length<most&&!draft.some(d=>Math.hypot(d[0]-p[0],d[1]-p[1])<apart))draft.push([Math.round(p[0]),Math.round(p[1])])
    compose()
  }
  function open(meet:Meet){
    const stage=phase(meet.at,Date.now()),first=label(meet.stops[0])
    telemetry?.used('meet','opened')
    page(meet.stops.length>1?tr('Прогулянка з друзями'):first,tr('Вас запросили'),
      (meet.at?'<p><b>'+when(meet.at)+'</b>'+(stage==='now'?' · '+tr('саме зараз'):stage==='over'?' · '+tr('уже минуло, але місце на вас чекає'):'')+'</p>':'')+
      (meet.stops.length>1?steps(meet.stops):'')+
      '<p>'+tr('Дорога з’явиться на мапі. Друзів у місті видно на вулиці й на мапі.')+'</p>'+
      '<div class="acts"><button type="button" class="way">'+icon('turn')+tr('Показати дорогу')+'</button><button type="button" class="jump">'+icon('walk')+tr('Перейти одразу')+'</button></div>')
    dlg.querySelector<HTMLButtonElement>('.way')!.onclick=()=>set(meet)
    dlg.querySelector<HTMLButtonElement>('.jump')!.onclick=()=>{
      dlg.close()
      ui.arrive?.(meet.stops[0],first,()=>{
        plan=meet;told=stage!=='ahead'
        if(meet.stops.length>1)walk.start(meet.stops.slice(1),ui.atlas)
      })
    }
    dlg.querySelector<HTMLElement>('.way')!.focus()
  }
  offer()
  const button=document.getElementById('meetHere')
  if(button)button.hidden=false
  return {
    add,
    /** Shows the meeting of the page's own address, once. */
    receive(){
      const meet=readMeet(location.search,ui.atlas.city.bounds)
      if(!meet)return
      const url=new URL(location.href)
      url.searchParams.delete('meet');url.searchParams.delete('at')
      history.replaceState(history.state,'',url)
      open(meet)
    },
    frame(dt:number){
      const done=walk.step(ui.atlas,ui.player.x,ui.player.z)
      if(done!==undefined&&walk.left)ui.toast(tr('Далі')+': '+label(ui.atlas.goal!),4000)
      since+=dt
      if(since<1)return
      since=0
      if(plan?.at&&!told&&phase(plan.at,Date.now())!=='ahead'){told=true;ui.toast(tr('Час зустрічі')+' · '+label(plan.stops[0]),5000)}
    }
  }
}

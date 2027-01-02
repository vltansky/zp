import {icon} from './controlIcons.ts'
import {closeMark} from './cardKeys.ts'
import {placeName,tr} from './i18n.ts'
import {telemetry} from './telemetry.ts'
import {cityDistrict} from './cityDistrict.ts'
import {shownName} from './cityHud.ts'
import {countdown} from './discover/happening.ts'
import type {Controls} from './control.ts'
import type {Point} from './types.ts'
import {meetupKinds,type Meetup,type MeetupKind,type MeetupList,type MeetupNo,type MeetupRequest} from './meetupWire.ts'

// Player meetups («Збори»). On the map a player marks a spot, or takes their own
// place, and picks a kind and a start. Everyone in the same city sees the marker
// and the list, joins with «Я буду» and gets a reminder 5 minutes before and at
// the start, in the style of the match notice. There is no free text.

const kindName:Record<MeetupKind,string>={meet:'Зустріч',drift:'Дрифт',race:'Гонка',column:'Колона',rp:'РП'}
const kindIcon:Record<MeetupKind,string>={meet:'people',drift:'car',race:'flag',column:'car',rp:'chat'}
const called=5*60_000,life=30*60_000

type Link={
  /** Sends to the relay; false when there is no connection. */
  send(event:MeetupRequest):boolean
  admin():boolean
  /** What everyone reads for a guest name. */
  display(name:string):string
}

const style=`
#meetupOpen{gap:8px;margin-top:7px;width:100%;display:flex;align-items:center;justify-content:center;color:var(--accent);font-size:.91rem;border:1px solid var(--line);border-radius:8px} #meetupOpen[hidden]{display:none}
#meetupOpen svg,#meetups svg,#meetupCard svg{width:18px;height:18px}
#meetupForm{margin-top:8px;display:flex;flex-direction:column;gap:6px}
#meetupForm[hidden],#meetups[hidden],#meetupCard[hidden]{display:none}
#meetupForm .chips{display:flex;flex-wrap:wrap;gap:6px}
#meetupForm .chips button{flex:1 1 auto;min-height:36px;padding:4px 10px;border-radius:9px;background:oklch(.29 .008 265);font-size:.86rem}
#meetupForm .chips button[aria-pressed=true]{background:var(--accent);color:#1d1608;font-weight:650}
#meetupForm .go{min-height:40px;background:var(--accent);color:#1d1608;font-weight:700;border-radius:9px}
#meetupForm small{font-size:.78rem}
#meetups{flex:0 0 auto;border-bottom:1px solid var(--line);padding:8px 20px 4px;max-height:40%;overflow:auto}
#meetups h3{margin:0 0 4px;font-size:.82rem;font-weight:650;color:var(--muted);letter-spacing:.02em}
#meetups .row{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:4px 6px;padding:6px 0;border-top:1px solid var(--line)}
#meetups .row:first-of-type{border-top:0}
#meetups .row>span{flex:1 1 calc(100% - 26px);min-width:0}
#meetups .row b{display:block;font-size:.88rem;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#meetups .row small{display:block;font-size:.76rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#meetups .row button{flex:0 0 auto;width:auto;height:auto;min-height:32px;padding:2px 10px;border-radius:8px;font-size:.8rem;white-space:nowrap;background:oklch(.29 .008 265)}
#meetups .row button.go{background:var(--accent);color:#1d1608;font-weight:650}
#meetups .row button[aria-pressed=true]{outline:1px solid var(--accent);color:var(--accent)}
#meetups .row button.drop{color:var(--muted);padding:2px 7px}
#meetupCard{order:-1}
#meetupMarks{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#meetupMarks i{position:absolute;left:-15px;top:-15px;width:30px;height:30px;border-radius:50%;background:#ffc24d;border:2px solid #fff4d6;display:grid;place-items:center;box-shadow:0 0 0 4px #ffc24d44}
#meetupMarks i[hidden]{display:none}
#meetupMarks svg{width:16px;height:16px;color:#152321;stroke:#152321}
#meetupCard .what{cursor:default}
@media(max-width:790px){#meetups{padding:6px 15px 2px;max-height:40%}#meetupForm .chips button{min-height:38px}}
`

const esc=(s:string)=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')

export function meetups(ui:Controls,link:Link){
  const sheet=document.createElement('style')
  sheet.textContent=style
  document.head.append(sheet)
  const places=document.getElementById('places')
  const detail=document.getElementById('detail')
  let supported=false,list:Meetup[]=[],skew=0
  const now=()=>Date.now()+skew

  // Map panel: create button and form, and the list of meetups.
  const open=document.createElement('button'),form=document.createElement('div'),board=document.createElement('section')
  open.type='button';open.id='meetupOpen';open.hidden=true
  open.innerHTML=icon('people')+'<span></span>'
  form.id='meetupForm';form.hidden=true
  board.id='meetups';board.hidden=true
  board.setAttribute('aria-label',tr('Збори'))
  let kind:MeetupKind='meet',wait=0,spot:'pin'|'here'='here',tapped=false
  const chips=(name:string,items:[string,string][])=>'<div class="chips" data-'+name+'>'+items.map(([v,t])=>'<button type="button" data-v="'+v+'">'+esc(t)+'</button>').join('')+'</div>'
  form.innerHTML='<small class="where"></small>'+
    chips('kind',meetupKinds.map(k=>[k,tr(kindName[k])]))+
    chips('spot',[['pin',tr('Вибрана точка')],['here',tr('Я тут')]])+
    chips('wait',[['0',tr('Зараз')],['10',tr('Через 10 хв')],['20',tr('Через 20 хв')]])+
    '<button type="button" class="go">'+tr('Оголосити збір')+'</button>'
  if(detail){
    const meetHere=document.getElementById('meetHere')
    ;(meetHere??detail.lastElementChild)?.after(open,form)
    if(!meetHere)detail.append(open,form)
  }
  const aside=places?.querySelector('aside')
  // At the top of the map panel, so players see the meetups when they open the map.
  if(aside&&detail){const header=aside.querySelector(':scope>header');if(header)header.after(board);else detail.before(board)}

  const where=()=>{
    const p=ui.atlas.selection
    return spot==='here'?[ui.player.x,ui.player.z] as Point:(p.p as Point)
  }
  function label(p:Point){
    let best:string|undefined,far=220
    for(const s of [...(ui.atlas.sights?.()??[]),...ui.atlas.city.places]){
      const d=Math.hypot(s.p[0]-p[0],s.p[1]-p[1])
      if(d<far){far=d;best=placeName(s.name)}
    }
    if(best)return best
    const road=ui.player.world.street(...p,true,true).edge?.r.name
    return road?placeName(road):cityDistrict(p[0],p[1])??tr('Точка на мапі')
  }
  function paintForm(){
    for(const b of form.querySelectorAll<HTMLButtonElement>('[data-kind] button'))b.setAttribute('aria-pressed',String(b.dataset.v===kind))
    for(const b of form.querySelectorAll<HTMLButtonElement>('[data-spot] button'))b.setAttribute('aria-pressed',String(b.dataset.v===spot))
    for(const b of form.querySelectorAll<HTMLButtonElement>('[data-wait] button'))b.setAttribute('aria-pressed',String(Number(b.dataset.v)===wait))
    const p=where()
    form.querySelector('.where')!.textContent=(spot==='here'?tr('Там, де ви зараз'):tr('Вибрана точка'))+' · '+label(p)
  }
  form.addEventListener('click',e=>{
    const b=(e.target as HTMLElement).closest('button')
    if(!b)return
    const group=b.parentElement?.dataset
    if(group?.kind!==undefined)kind=b.dataset.v as MeetupKind
    else if(group?.spot!==undefined){spot=b.dataset.v as 'pin'|'here';if(spot==='pin')tapped=true}
    else if(group?.wait!==undefined)wait=Number(b.dataset.v)
    else if(b.classList.contains('go')){
      const [x,z]=where()
      if(link.send({type:'meetup',kind,wait,x:Math.round(x),z:Math.round(z)})){
        telemetry?.used('meetup','create-'+kind)
        form.hidden=true
      }else ui.toast(tr('Немає зв’язку з містом'))
    }
    if(!form.hidden&&b.parentElement!==form)paintForm()
  })
  open.onclick=()=>{
    if(!form.hidden){form.hidden=true;return}
    // A selected point on the map is the spot; otherwise the player's own place.
    spot=tapped?'pin':'here'
    form.hidden=false
    paintForm()
    form.scrollIntoView({block:'nearest',behavior:'instant'})
    telemetry?.used('meetup','open')
  }
  // Choosing another point moves the spot to it.
  places?.querySelector('#atlas')?.addEventListener('pointerup',()=>setTimeout(()=>{
    tapped=true
    if(form.hidden)return
    spot='pin'
    paintForm()
  }))

  const who=(m:Meetup)=>m.nick||link.display(m.by)
  const when=(m:Meetup,t:number)=>m.start>t?tr('через ')+countdown(m.start-t):tr('вже почалося')
  const going=(m:Meetup)=>m.going+' '+tr(m.going===1?'учасник':m.going>=2&&m.going<=4?'учасники':'учасників')
  let painted=''
  function paintBoard(){
    const live=supported?list.filter(m=>m.start+life>now()):[]
    board.hidden=!live.length
    open.querySelector('span')!.textContent=tr('Збір тут')+(live.length?' · '+live.length:'')
    const t=now()
    const key=live.map(m=>[m.id,m.going,m.joined?1:0,m.mine?1:0,when(m,t),link.admin()?1:0].join(':')).join('|')
    if(key===painted)return
    painted=key
    board.replaceChildren()
    const h=document.createElement('h3')
    h.textContent=tr('Збори')+' · '+live.length
    board.append(h)
    for(const m of live){
      const row=document.createElement('div')
      row.className='row'
      row.dataset.id=String(m.id)
      row.innerHTML=icon(kindIcon[m.kind])+'<span><b></b><small></small></span>'
      row.querySelector('b')!.textContent=tr(kindName[m.kind])+' · '+label([m.x,m.z])
      row.querySelector('small')!.textContent=who(m)+' · '+when(m,t)+' · '+going(m)
      const add=(cls:string,text:string,fn:()=>void,pressed?:boolean)=>{
        const b=document.createElement('button')
        b.type='button';b.className=cls;b.textContent=text
        if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed))
        b.onclick=fn
        row.append(b)
      }
      if(!m.mine)add('join',m.joined?tr('Буду ✓'):tr('Я буду'),()=>{
        if(link.send({type:'meetup-join',id:m.id,on:!m.joined})&&!m.joined)telemetry?.used('meetup','join-'+m.kind)
      },!!m.joined)
      add('go',tr('Поїхати'),()=>go(m))
      if(m.mine)add('drop',tr('Скасувати'),()=>link.send({type:'meetup-drop',id:m.id}))
      else if(link.admin())add('drop',tr('Прибрати'),()=>{if(confirm(tr('Прибрати цей збір?')))link.send({type:'meetup-drop',id:m.id})})
      const x=row.querySelector<HTMLButtonElement>('.drop')
      if(x)x.setAttribute('aria-label',m.mine?tr('Скасувати свій збір'):tr('Прибрати збір'))
      board.append(row)
    }
  }
  function go(m:Meetup){
    telemetry?.used('meetup','go-'+m.kind)
    const text=tr(kindName[m.kind])+' · '+label([m.x,m.z])
    if(ui.arrive)ui.arrive([m.x,m.z],text,()=>{})
    else{ui.atlas.goal=[m.x,m.z];ui.atlas.render()}
  }

  // Markers on the full map: the canvas draws events only on the minimap, so
  // the full map gets the same amber badges as DOM marks over it.
  const side=document.getElementById('mapSide')
  const marks=document.createElement('div')
  marks.id='meetupMarks'
  side?.append(marks)
  function placeMarks(){
    const live=supported&&places?.hasAttribute('open')?list.filter(m=>m.start+life>now()):[]
    if(marks.childElementCount!==live.length||[...marks.children].some((c,i)=>(c as HTMLElement).dataset.id!==String(live[i].id))){
      marks.replaceChildren(...live.map(m=>{
        const d=document.createElement('i')
        d.dataset.id=String(m.id)
        d.innerHTML=icon(kindIcon[m.kind])
        d.title=tr(kindName[m.kind])+' · '+label([m.x,m.z])
        return d
      }))
    }
    const canvas=ui.atlas.map,w=canvas.clientWidth,h=canvas.clientHeight
    live.forEach((m,i)=>{
      const el=marks.children[i] as HTMLElement
      const x=w/2+(m.x-ui.atlas.cx)*ui.atlas.zoom,y=h/2+(m.z-ui.atlas.cz)*ui.atlas.zoom
      el.hidden=x<0||y<0||x>w||y>h
      el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)'
    })
  }
  // Markers on the minimap, drawn like the match marker.
  const previous=ui.atlas.events
  ui.atlas.events=()=>[...(previous?.()??[]),...supported?list.filter(m=>m.start+life>now()).map(m=>({icon:kindIcon[m.kind],p:[m.x,m.z] as Point})):[] ]

  // Reminders for those who said «Я буду».
  const card=document.createElement('div'),what=document.createElement('div'),goBtn=document.createElement('button'),no=document.createElement('button')
  card.id='meetupCard';card.className='newsCard'
  what.className='what'
  what.innerHTML='<i></i><span><small></small><b></b></span>'
  goBtn.type='button';goBtn.className='go';goBtn.textContent=tr('Поїхати')
  no.type='button';no.className='x';no.innerHTML=closeMark(ui.touch);no.setAttribute('aria-label',tr('Закрити'))
  card.append(what,goBtn,no)
  card.hidden=true
  ;(document.getElementById('news')??document.body).append(card)
  const told=new Set<string>()
  let showing:{m:Meetup,until:number}|undefined
  const hideCard=()=>{showing=undefined;card.hidden=true}
  no.onclick=hideCard
  goBtn.onclick=()=>{if(showing){const m=showing.m;hideCard();go(m)}}
  function remind(){
    const t=now()
    if(showing&&(t>showing.until||!list.some(m=>m.id===showing!.m.id)))hideCard()
    if(!supported||document.hidden)return
    for(const m of list){
      if(!m.joined)continue
      const stage=t>=m.start?'start':m.start-t<=called?'soon':''
      if(!stage)continue
      const key=m.id+stage
      if(told.has(key))continue
      told.add(key)
      // A meetup that started long before the player joined the city is not announced.
      if(stage==='start'&&t-m.start>90_000)continue
      showing={m,until:t+14_000}
      what.querySelector('i')!.innerHTML=icon(kindIcon[m.kind])
      what.querySelector('small')!.textContent=stage==='start'?tr('Збір почався'):tr('Збір через ')+countdown(m.start-t)
      what.querySelector('b')!.textContent=tr(kindName[m.kind])+' · '+label([m.x,m.z])
      card.hidden=false
      telemetry?.used('meetup','remind-'+stage)
    }
  }
  setInterval(()=>{
    if(!supported)return
    paintBoard()
    remind()
    if(places?.hasAttribute('open'))ui.atlas.render()
    placeMarks()
  },1000)
  places?.addEventListener('toggle',()=>{open.hidden=!supported;paintBoard();setTimeout(placeMarks,50)})
  side?.addEventListener('pointermove',()=>requestAnimationFrame(placeMarks))
  side?.addEventListener('wheel',()=>requestAnimationFrame(placeMarks),{passive:true})
  side?.addEventListener('pointerup',()=>setTimeout(placeMarks,30))

  const reasons:Record<MeetupNo['why'],string>={
    muted:'Вам вимкнено чат, тож збір оголосити не можна.',
    active:'У вас уже є збір. Скасуйте його, щоб оголосити новий.',
    cooldown:'Новий збір можна оголосити через 15 хвилин після попереднього.',
    full:'У місті вже 10 зборів. Спробуйте пізніше.',
    gone:'Цього збору вже немає.',
    rate:'Забагато натискань. Зачекайте трохи.',
    bad:'Не вдалося оголосити збір.'
  }
  return {
    /** The relay said in its welcome that it keeps meetups. */
    support(on:boolean){
      supported=on
      if(!on){list=[];hideCard()}
      open.hidden=!on
      paintBoard()
    },
    receive(event:MeetupList){
      if(typeof event.now==='number')skew=event.now-Date.now()
      const before=new Map(list.map(m=>[m.id,m]))
      list=Array.isArray(event.list)?event.list:[]
      for(const m of list)if(m.mine&&!before.has(m.id)){ui.toast(tr('Збір оголошено. Його бачать усі в місті.'),4000);form.hidden=true}
      supported=true
      open.hidden=false
      painted=''
      paintBoard()
      remind()
      if(places?.hasAttribute('open'))ui.atlas.render()
      placeMarks()
    },
    refused(event:MeetupNo){
      ui.toast(tr(reasons[event.why]??reasons.bad),4500)
    }
  }
}

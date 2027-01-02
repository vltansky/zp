import {matchWay} from '../matchday/attendance.ts'
import {english,tr} from '../i18n.ts'
import {keyCap} from '../cardKeys.ts'
import {icon} from '../controlIcons.ts'
import {telemetry} from '../telemetry.ts'
import type {Player} from '../motion.ts'
import type {Point} from '../types.ts'
import {album,found} from '../album.ts'
import {bestTime} from '../bestTime.ts'
import {duration} from '../itinerary.ts'
import {metres} from '../navigation.ts'
import {challenges} from './challenges.ts'
import {diary} from './diary.ts'
import {playerStore} from '../playerSave.ts'
import {ghostRunner} from './ghost.ts'
import {load} from './trace.ts'
import {around,type Thing} from './around.ts'
import {eventCard} from './eventCard.ts'
import {marked} from './joint.ts'
import {gathering} from './gather.ts'
import {crowd,due,soon,type Happening} from './happening.ts'
import {arenaCentre} from '../arenaPlan.ts'
import {matchWindow} from '../matchday/schedule.ts'
import {matchClock,matchGuide,type MatchHost} from './matchGuide.ts'
import {matchStand} from '../matchday/guide.ts'
import {storyMarks} from './marks.ts'
import {invites} from './invite.ts'
import {closest,finder} from './finder.ts'
import {discoveries,kinds,type Discovery} from './places.ts'
import type {Atlas,Sight} from '../map.ts'
import type {PerspectiveCamera,Scene} from 'three'
import {photos,type Photo} from './photos.ts'
import {style} from './style.ts'

interface Panel{
  pastimes?:{holding?:string|number;balls?:Map<string,{x:number;z:number}>;look(p:Player):{first?:boolean}|undefined}
  player:Player
  paused:boolean
  last:number
  touch:boolean
  photo:{readonly active:boolean}
  overlook:{readonly active:boolean}&NonNullable<MatchHost['overlook']>
  atlas:Atlas
  story?:(id:string)=>void
  // Takes the player to the first point and starts the clock.
  race?:(route:{id:string;from:Point;to:Point;drive:boolean;title:string;wait?:boolean})=>void
  begin?:(route:{id:string;from:Point;to:Point;drive:boolean;title:string})=>void
  mapFinds?:(id?:string)=>void
  talk?:{readonly offer:string|undefined;readonly card?:{note:string;title:string;go:string};readonly wide?:boolean;use():void}
  openFinds?:(page?:'catch')=>void
  toast(s:string,ms?:number):void
  invite?:(p:Point)=>void
  arrive?:MatchHost['arrive']
  release():void
}
const every=.2
// Seconds the card stays, and seconds that E offers a story already read. A new
// one is offered for as long as the player stands there.
const shown=9,offered=12
// Metres above the street that still count as a visit. Higher up it is a view.
const above=14
// The big map treats an id that starts with poi/ as a spot to walk or travel to.
const pin='poi/find/'
const hintsKey='zp-finds-hints'
// What only the camera finds, see album.ts. It has a caption instead of a story.
type Shot=Pick<Discovery,'id'|'title'|'hint'|'story'|'at'>&Partial<Discovery>
const shots:readonly Shot[]=album.filter(f=>!discoveries.some(d=>d.id===f.id)).map(({id,title,hint,note,at})=>({id,title,hint,at,story:[note]}))
const pages:readonly Shot[]=[...discoveries,...shots]
const mark=(d:Shot)=>d.kind??'camera'
const sort=(d:Shot)=>d.kind?kinds[d.kind]:tr('Фотоальбом')
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')

// The licences ask for the author, the licence and a word about changes.
const link=(name:string,url:string)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>'
const picture=(s:Photo,title:string)=>'<figure><img src="'+esc(s.src)+'" width="'+s.size[0]+'" height="'+s.size[1]+'" alt="'+esc(title)+'"><figcaption>'+
  tr('Фото')+' '+s.year+': '+esc(s.author)+' · '+(s.terms?link(s.licence,s.terms):esc(s.licence))+' · '+link('Wikimedia Commons',s.page)+', '+(s.cut?tr('обрізано й зменшено'):tr('зменшено'))+'</figcaption></figure>'

// Places tell their story to whoever comes by. Nothing here sets a task, pays or
// blocks the way: a player who ignores the card never has to touch it.
export function discover(ui:Panel,scene:Scene,camera:PerspectiveCamera,calm:boolean,busy:()=>boolean){
  const p=ui.player,book=diary(()=>playerStore),find=finder(discoveries),talk=ui.talk
  let taken=new Set(found())
  const total=pages.length,known=(id:string)=>book.has(id)||taken.has(id),count=()=>pages.filter(d=>known(d.id)).length
  let hints=true,since=0,card=0,merged=-1e9,ask=0,shooting=false,sights:Sight[]=[]
  try{hints=localStorage.getItem(hintsKey)!=='0'}catch{/* This visit only. */}
  const sheet=document.createElement('style')
  sheet.textContent=style
  document.head.append(sheet)
  const root=document.getElementById('ui')!
  const chip=document.createElement('button'),dlg=document.createElement('dialog')
  chip.id='found';chip.type='button';chip.hidden=true
  // The button itself comes and goes, so a line that stays tells a screen reader.
  const said=document.createElement('div')
  said.id='foundSaid';said.setAttribute('role','status')
  dlg.id='finds';dlg.setAttribute('aria-labelledby','findsTitle')
  ;(document.getElementById('news')??root).append(chip)
  root.append(said,dlg)

  function page(title:string,eyebrow:string,body:string,back?:()=>void){
    dlg.innerHTML='<header><div><p class="eyebrow">'+esc(eyebrow)+'</p><h2 id="findsTitle">'+esc(title)+'</h2></div>'+
      '<button type="button" class="close" aria-label="'+tr('Закрити')+'">'+icon('close')+'</button></header><div class="body">'+body+'</div>'
    dlg.querySelector<HTMLButtonElement>('.close')!.onclick=()=>dlg.close()
    dlg.oncancel=e=>{if(back){e.preventDefault();back()}}
    if(!dlg.open){
      if(document.pointerLockElement)document.exitPointerLock()
      ui.release();ui.paused=true
      chip.hidden=true;card=0
      dlg.showModal()
    }
  }
  function story(d:Shot,back?:()=>void){
    book.read(d.id);ask=0
    telemetry?.used('story',d.id)
    const entry=book.entry(d.id)
    page(d.title,sort(d),(photos[d.id]??[]).map(s=>picture(s,d.title)).join('')+d.story.map(t=>'<p>'+esc(t)+'</p>').join('')+
      challenges.filter(c=>c.from===d.id||c.to===d.id).map(c=>{
        const best=bestTime(c.id)
        return '<div class="try"><b>'+esc(c.title)+'</b><p>'+esc(c.why)+(best!==undefined&&load(c.id)?' '+tr('Поруч рухатиметься тінь вашого рекорду.'):'')+'</p><button type="button" data-run="'+c.id+'">'+icon(c.drive?'car':'walk')+tr('На час')+(best===undefined?'':tr(' · рекорд ')+duration(best))+'</button>'+(joint.is(c.id)?'<button type="button" class="joint">'+icon('people')+esc(tr('Спільний старт о ')+joint.hour)+'</button>':'')+'</div>'
      }).join('')+
      '<p class="source">'+(d.source?tr('Джерело')+': '+d.source.map(([name,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>').join(', ')+'<br>':'')+
      (entry?tr('Ви тут уперше')+': '+new Date(entry.at).toLocaleDateString(english?'en-GB':'uk-UA')+'<br>':'')+(taken.has(d.id)?tr('Є у фотоальбомі')+' ★':album.some(f=>f.id===d.id)?tr('Для фотоальбому: знайдіть це у фоторежимі'):'')+'</p>'+
      '<div class="acts"><button type="button" class="all">'+icon('back')+tr('Цікаві місця')+'</button>'+(d.at.length?'<button type="button" class="see">'+icon('map')+tr('На мапі')+'</button><button type="button" class="way">'+icon('turn')+tr('Показати дорогу')+'</button>':'')+'</div>',back)
    dlg.querySelector<HTMLButtonElement>('.all')!.onclick=()=>list(d.id)
    for(const b of dlg.querySelectorAll<HTMLButtonElement>('[data-run]'))b.onclick=()=>{
      const c=challenges.find(c=>c.id===b.dataset.run)!,start=pages.find(d=>d.id===c.from)!.at[0],end=pages.find(d=>d.id===c.to)!.at.at(-1)!
      dlg.close()
      ui.race?.({...c,from:start,to:end})
    }
    const together=dlg.querySelector<HTMLButtonElement>('.joint')
    if(together)together.onclick=()=>joint.open(()=>story(d,back))
    const see=dlg.querySelector<HTMLButtonElement>('.see'),way=dlg.querySelector<HTMLButtonElement>('.way')
    if(see)see.onclick=()=>{dlg.close();ui.mapFinds?.(pin+d.id)}
    if(way)way.onclick=()=>{
      ui.atlas.goal=closest(d,p.x,p.z).p
      dlg.close()
      // The map underneath, if the story was opened from it.
      ui.atlas.render()
    }
    dlg.querySelector<HTMLElement>('.close')!.focus()
  }
  type Near={icon:string;title:string;note:string;go:()=>void}
  function nearby(){
    const lead=(p:Point)=>()=>{dlg.close();ui.atlas.goal=p;ui.atlas.render();ui.toast(tr('Дорога на мапі'))}
    const fresh=pages.filter(d=>d.at.length&&!known(d.id)),things:Thing<Near>[]=[
      ...(ui.atlas.callers?.()??[]).map(c=>({sort:c.note?'game' as const:'task' as const,p:c.p,what:{icon:'star',title:c.who,note:c.note?tr('гра на місці'):tr('має для вас завдання'),go:()=>{c.picked?.();lead(c.p)()}}})),
      ...(fresh.length?fresh:pages.filter(d=>d.at.length)).map(d=>({sort:'place' as const,p:closest(d,p.x,p.z).p,what:{icon:mark(d),title:d.title,note:fresh.length?tr('ви тут ще не були'):sort(d),go:()=>story(d,()=>list())}})),
      ...(ui.atlas.people?.()??[]).map(m=>({sort:'player' as const,p:[m.x,m.z] as Point,what:{icon:'people',title:m.name,note:tr('гравець онлайн'),go:lead([m.x,m.z])}})),
      ...(ui.atlas.craft?.()??[]).map(m=>({sort:'craft' as const,p:[m.x,m.z] as Point,what:{icon:m.kind==='heli'?'heli':'boat',title:m.kind==='heli'?tr('Гелікоптер'):tr('Човен'),note:tr('можна взяти'),go:lead([m.x,m.z])}}))]
    return [{icon:'flag',title:joint.title,note:tr('Спільний старт о ')+joint.hour,go:()=>joint.open(()=>list())},
      ...happenings().filter(h=>h.id!=='start').map(h=>({icon:h.icon,title:h.title,note:h.note+' · '+(h.id==='match'?matchClock()+' · ':'')+metres(Math.hypot(h.p[0]-p.x,h.p[1]-p.z)),
        go:()=>{if(h.id==='rally'){dlg.close();ui.atlas.rally?.()?.open()}else if(h.id==='match'){dlg.close();guide.go('stand','marker')}else lead(h.p)()}})),
      ...around(things,[p.x,p.z]).map(({what,d})=>({...what,note:what.note+' · '+metres(d)}))]
  }
  function list(from?:string){
    const close=nearby()
    taken=new Set(found())
    const n=count()
    page(tr('Цікаві місця'),tr('Ви були тут')+': '+n+tr(' з ')+total,
      '<p>'+(n===total?tr('Ви були всюди. Гарно знаєте місто!'):tr('Історію кожного місця можна прочитати тут, на мапі або просто на вулиці, клавішею E.'))+'</p>'+
      (book.saved?'':'<p>'+tr('Браузер не зберігає дані цієї сторінки. Позначки зникнуть, коли її закриєте.')+'</p>')+
      '<div class="acts"><button type="button" class="see">'+icon('map')+tr('Показати на мапі')+'</button><button type="button" class="fish">'+icon('fish')+tr('Книга улову')+'</button></div>'+
      '<h3>'+tr('Поруч')+'</h3><ul>'+close.map((c,i)=>'<li><button type="button" data-near="'+i+'">'+icon(c.icon)+'<span><b>'+esc(c.title)+'</b><small>'+esc(c.note)+'</small></span></button></li>').join('')+'</ul><h3>'+tr('Усі місця')+'</h3>'+
      '<ol>'+pages.map(d=>'<li><button type="button" data-id="'+d.id+'"'+(known(d.id)?' class="seen"':'')+'>'+icon(mark(d))+'<span><b>'+esc(d.title)+'</b><small>'+
        (known(d.id)?tr('Ви тут були')+(taken.has(d.id)?' · ★':''):esc(d.hint))+'</small></span></button></li>').join('')+'</ol>'+
      '<label>'+tr('Показувати позначки й підказки біля місць')+'<input type="checkbox"'+(hints?' checked':'')+'></label>')
    for(const b of dlg.querySelectorAll<HTMLButtonElement>('ol button'))b.onclick=()=>{
      const d=pages.find(d=>d.id===b.dataset.id)!
      story(d,()=>list(d.id))
    }
    dlg.querySelector<HTMLButtonElement>('.see')!.onclick=()=>{dlg.close();ui.mapFinds?.()}
    dlg.querySelector<HTMLButtonElement>('.fish')!.onclick=()=>fishBook(()=>list())
    for(const b of dlg.querySelectorAll<HTMLButtonElement>('[data-near]'))b.onclick=close[Number(b.dataset.near)].go
    const box=dlg.querySelector('input')!
    box.onchange=()=>{
      hints=box.checked
      if(!hints){ask=0;telemetry?.used('off','finds')}
      try{localStorage.setItem(hintsKey,hints?'1':'0')}catch{/* This visit only. */}
    }
    ;(dlg.querySelector<HTMLElement>('[data-id="'+from+'"]')??dlg.querySelector<HTMLElement>('.close'))!.focus()
  }
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()}
  dlg.onclose=()=>{ui.paused=!!document.querySelector('dialog[open]');ui.last=0}
  // The city's own shortcuts must not fire behind the page. The key that opened
  // a story closes it too.
  dlg.addEventListener('keydown',e=>{
    if(e.code==='KeyE'&&!e.repeat&&!(e.target instanceof HTMLInputElement)){e.preventDefault();dlg.close()}
    e.stopPropagation()
  })
  chip.onclick=()=>{const d=discoveries.find(d=>d.id===chip.dataset.id);if(d)story(d)}
  // A tap on the sign itself. The captured mouse has no place on the screen, E is for it.
  let press:{x:number;y:number;at:number}|undefined
  const game=document.getElementById('game')
  // The left thumb's zone lies over half of a phone's picture.
  window.addEventListener('pointerdown',e=>{press=e.isPrimary&&(e.target===game||(e.target as HTMLElement).id==='stick')&&!document.pointerLockElement?{x:e.clientX,y:e.clientY,at:e.timeStamp}:undefined})
  window.addEventListener('pointerup',e=>{
    const from=press
    press=undefined
    if(!from||!e.isPrimary||ui.paused||e.timeStamp-from.at>450||Math.hypot(e.clientX-from.x,e.clientY-from.y)>12)return
    const box=game!.getBoundingClientRect(),d=signs.tap(e.clientX-box.left,e.clientY-box.top,box.width,box.height)
    if(d)story(d)
  })
  function fishBook(back?:()=>void){
    telemetry?.used('open','catch')
    void import('../pastimes/catchBook.ts').then(m=>m.openCatch({ui,dlg,page},back),()=>ui.toast(tr('Ще мить: місто завантажується')))
  }
  ui.openFinds=page=>{
    if(page==='catch'){fishBook();return}
    telemetry?.used('open','finds');list()
  }

  // A place never takes the key from a person, a bus, the player's own
  // car, a tram to drive, or a rod, ball and other small thing already at hand.
  const handy=()=>ui.pastimes?.holding!==undefined||!!ui.pastimes?.look(p)?.first
  const signs=storyMarks(scene,p.world,camera,discoveries,known,calm,ui.touch,ui.touch?tr('Торкніться, щоб прочитати'):tr('Підійдіть і натисніть E'))
  const near=()=>!ui.atlas.timed&&!busy()&&Math.abs(p.speed)<2.5&&(p.drive||!p.byCar&&!p.nearbyCar?.()&&!p.nearbyTram?.()&&!handy())?signs.at(p.x,p.z,p.drive)??(ask>0?find.here:undefined):undefined
  // A station offers trains over its whole square, so only the sign underfoot goes
  // before it. The notice of a new place reaches as far as the square and would hide the trains.
  const prior=()=>talk?.offer&&!(talk.wide&&near()&&signs.at(p.x,p.z,p.drive))?talk:undefined
  ui.talk={
    get offer(){
      const first=prior()?.offer
      if(first)return first
      const d=near()
      return d&&tr('Історія місця · ')+d.title
    },
    // The prompt and the notice of a new place are one card while the player stands there.
    get card(){
      const first=prior()
      if(first)return first.card
      const d=near()
      if(!d)return
      const fresh=card>0&&chip.dataset.id===d.id
      if(fresh)merged=performance.now()
      return {note:fresh?tr('Нове місце')+' · '+count()+tr(' з ')+total:tr('Історія місця'),title:d.title,go:tr('Історія')}
    },
    use(){
      const d=prior()?undefined:near()
      if(d)story(d)
      else talk?.use()
    }
  }
  const joint=gathering(ui,dlg,page,busy,survey)
  // What starts soon or goes on now, for the card, the list and the small map.
  function timed(now=Date.now()):Happening[]{
    const w=matchWindow(now)
    return [
      {id:'match',icon:'ball',short:tr('Матч'),title:tr('Шахтар – Таврія'),note:tr('Матч на Славутич-Арені'),p:arenaCentre,near:80,at:w.kickoffAt,live:w.state==='live'},
      {id:'start',icon:'flag',short:tr('Старт'),title:joint.title,note:tr('Спільний старт о ')+joint.hour,p:joint.spot,near:45,at:joint.time}
    ]
  }
  function happenings():Happening[]{
    const group=crowd((ui.atlas.people?.()??[]).filter(m=>!m.away),[p.x,p.z])
    // Everyone in the city is called to it, so it leads the list. A member has the card already.
    const call=ui.atlas.rally?.()
    return [...(call?.mark&&!call.joined?[{id:'rally' as const,icon:'people',short:'',title:call.title,note:tr('Подія для всього міста'),p:call.mark,near:60}]:[]),
      ...timed().filter(h=>soon(h,Date.now())),...(group?[{id:'crowd' as const,icon:'people',short:'',title:tr('Гравці разом: ')+group.count,note:tr('Гурт гравців'),p:group.p,near:60}]:[])]
  }
  let marks:{at:number;list:Happening[]}={at:0,list:[]}
  ui.atlas.events=()=>{
    if(document.body.classList.contains('gaming'))return []
    const now=Date.now()
    if(now-marks.at>1000||now<marks.at)marks={at:now,list:hints?[...due(timed(now),now,marked,[p.x,p.z]),...timed(now).filter(h=>h.id==='match'&&h.live)]:[]}
    return marks.list
  }
  const guide=matchGuide(ui)
  const events=eventCard({
    join(){guide.go('stand','notice')},
    root:document.getElementById('news')??root,touch:ui.touch,here:()=>[p.x,p.z],list:happenings,timed,
    say:text=>{said.textContent=text},
    lead(h){if(h.id==='rally'){ui.atlas.rally?.()?.open();return}ui.atlas.goal=h.p;ui.atlas.render();ui.toast(tr('Дорога на мапі'))},
    open(h){if(h.id==='start')joint.open();else return false;return true}
  })
  // Built anew only when a visit or a photograph changes something.
  let matchBadge:string|undefined,matchCheck=0
  function matchStep(dt:number){
    matchCheck+=dt
    if(matchCheck<1)return
    matchCheck=0
    const w=matchWindow(Date.now())
    const nextBadge=w.state==='live'?tr('матч триває'):w.state==='soon'?tr('матч за ')+w.minutesUntil+tr(' хв'):undefined
    if(nextBadge!==matchBadge){matchBadge=nextBadge;survey()}
    else if(matchBadge){
      const marker=sights.find(s=>s.id===pin+'slavutych')
      if(marker){
        const clock=matchClock()
        marker.name=tr('Матч')+' · '+marker.current+' · '+clock
        marker.note=tr('Суперкубок 2010. Перейдіть на північну трибуну дивитися матч або на поле — грати своїм м’ячем.')+' '+clock
        if(document.querySelector('#places[open]'))ui.atlas.render()
      }
    }
  }
  function survey(){
    sights=pages.filter(d=>d.at.length).map(d=>{
      const match=d.id==='slavutych'&&!!matchBadge
      const [x,z]=match?matchStand:d.at[d.at.length>>1],seen=known(d.id),start=joint.at(d.id)??(d.id==='slavutych'?matchBadge:undefined)
      return {id:pin+d.id,name:match?tr('Матч')+' · '+d.title+' · '+matchClock():start?d.title+' · '+start:d.title,current:d.title,p:[x,z],target:[x,z],note:match?tr('Суперкубок 2010. Перейдіть на північну трибуну дивитися матч або на поле — грати своїм м’ячем.')+' '+matchClock():d.story[0],icon:match?'ball':start?'star':mark(d),seen}
    })
    if(document.querySelector('#places[open]'))ui.atlas.render()
  }
  survey()
  // Wix can finish restoring after this page's discovery controller starts.
  // Refresh only on restore so the map and open checklist see the merged diary.
  window.addEventListener('zp-progress-restored',()=>{
    book.refresh()
    taken=new Set(found())
    survey()
    if(dlg.open&&dlg.querySelector('ol [data-id]')){
      const top=dlg.querySelector('.body')!.scrollTop
      list(dlg.querySelector<HTMLElement>('[data-id]:focus')?.dataset.id)
      dlg.querySelector('.body')!.scrollTop=top
    }
  })
  ui.atlas.sights=()=>sights
  ui.story=id=>{const d=pages.find(d=>pin+d.id===id);if(d){telemetry?.used('map','finds');story(d)}}
  function visit(d:Discovery){
    const seen=taken.has(d.id),first=book.find(d.id)&&!seen
    if(first)telemetry?.used('find',d.id)
    if(!seen)survey()
    // Against the clock the visit counts without a word.
    if(!hints||ui.atlas.timed)return
    ask=book.entry(d.id)?.read?offered:Infinity
    if(!first)return
    chip.dataset.id=d.id
    chip.innerHTML=icon(mark(d))+'<span><small>'+tr('Нове місце')+' · '+count()+tr(' з ')+total+'</small><b>'+esc(d.title)+'</b></span>'+keyCap('KeyY',ui.touch)
    said.textContent=tr('Нове місце')+': '+d.title
    card=shown
  }
  const meeting=invites(ui,dlg,page,()=>sights)
  ui.invite=meeting.add
  meeting.receive()
  const rival=ghostRunner(scene,ui.atlas,p)
  return {
    frame(dt:number){
      rival.frame()
      if(!ui.paused){meeting.frame(dt);joint.frame(dt);matchStep(dt)}
      if(ui.photo.active)shooting=true
      else if(shooting){shooting=false;taken=new Set(found());survey()}
      signs.frame(ui.paused?0:dt,p.x,p.z,hints&&!busy()&&!ui.atlas.timed&&!ui.photo.active&&!ui.overlook.active&&!p.inClub&&!p.room)
      guide.frame(dt,!ui.paused&&!ui.photo.active&&!ui.overlook.active&&!ui.atlas.timed&&!busy()&&!document.body.classList.contains('learning'))
      events.frame(dt,hints&&!ui.paused&&!ui.photo.active&&!ui.overlook.active&&!ui.atlas.timed&&!busy()&&!document.body.classList.contains('learning'))
      if(ui.paused||ui.photo.active||ui.overlook.active){if(!chip.hidden)chip.hidden=true;return}
      // A task or the first lesson has the screen for itself. The place waits for the next visit.
      const held=busy()||document.body.classList.contains('learning')
      if(held){find.leave();ask=0;card=0}
      card=Math.max(0,card-dt)
      const away=!card||performance.now()-merged<400
      if(chip.hidden!==away)chip.hidden=away
      since+=dt
      if(since<every)return
      const step=since
      since=0
      if(ask&&Math.abs(p.speed)<2.5)ask=Math.max(0,ask-step)
      if(held||p.inClub||p.y-p.world.ground(p.x,p.z,p.y)>above){find.leave();return}
      const d=find.step(p.x,p.z,step)
      if(d)visit(d)
    }
  }
}

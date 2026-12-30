import {english,tr} from '../i18n.ts'
import {icon} from '../controlIcons.ts'
import {telemetry} from '../telemetry.ts'
import type {Player} from '../motion.ts'
import type {Point} from '../types.ts'
import {diary} from './diary.ts'
import {closest,finder} from './finder.ts'
import {discoveries,kinds,type Discovery} from './places.ts'
import {style} from './style.ts'

interface Panel{
  pastimes?:{holding?:string|number;look(p:Player):{first?:boolean}|undefined}
  player:Player
  paused:boolean
  last:number
  touch:boolean
  photo:{readonly active:boolean}
  overlook:{readonly active:boolean}
  atlas:{goal:Point|undefined;unknown?:()=>readonly Point[]}
  talk?:{readonly offer:string|undefined;use():void}
  openFinds?:()=>void
  release():void
}
const every=.2
// Seconds the card stays, and seconds of standing by a place that E opens its story.
const shown=9,offered=12
// Metres above the street that still count as a visit. Higher up it is a view.
const above=14
const hintsKey='zp-finds-hints'
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')

// Places tell their story to whoever comes by. Nothing here sets a task, pays or
// blocks the way: a player who ignores the card never has to touch it.
export function discover(ui:Panel,busy:()=>boolean){
  const p=ui.player,book=diary(()=>localStorage),find=finder(discoveries),talk=ui.talk
  const total=discoveries.length,count=()=>discoveries.filter(d=>book.has(d.id)).length
  let hints=true,since=0,card=0,ask=0,marks:Point[]=[]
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
  root.append(chip,said,dlg)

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
  function story(d:Discovery,back?:()=>void){
    book.read(d.id);ask=0
    telemetry?.used('story',d.id)
    const entry=book.entry(d.id)
    page(d.title,kinds[d.kind],d.story.map(t=>'<p>'+esc(t)+'</p>').join('')+
      '<p class="source">'+tr('Джерело')+': '+d.source.map(([name,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>').join(', ')+
      (entry?'<br>'+tr('Ви тут уперше')+': '+new Date(entry.at).toLocaleDateString(english?'en-GB':'uk-UA'):'')+'</p>'+
      '<div class="acts"><button type="button" class="all">'+icon('back')+tr('Мої відкриття')+'</button><button type="button" class="way">'+icon('map')+tr('Показати дорогу')+'</button></div>',back)
    dlg.querySelector<HTMLButtonElement>('.all')!.onclick=()=>list(d.id)
    dlg.querySelector<HTMLButtonElement>('.way')!.onclick=()=>{
      ui.atlas.goal=closest(d,p.x,p.z).p
      dlg.close()
    }
    dlg.querySelector<HTMLElement>('.close')!.focus()
  }
  function list(from?:string){
    const n=count()
    page(tr('Мої відкриття'),n+tr(' з ')+total,
      '<p>'+(n===total?tr('Ви знайшли всі місця. Гарно знаєте місто!'):tr('Місця відкриваються самі, коли ви проходите чи проїжджаєте поруч. Поспішати нікуди.'))+'</p>'+
      (book.saved?'':'<p>'+tr('Браузер не зберігає дані цієї сторінки. Відкриття зникнуть, коли її закриєте.')+'</p>')+
      '<ol>'+discoveries.map(d=>book.has(d.id)
        ?'<li><button type="button" data-id="'+d.id+'">'+icon('eye')+'<span><b>'+esc(d.title)+'</b><small>'+kinds[d.kind]+'</small></span></button></li>'
        :'<li><div><i aria-hidden="true">?</i><span><b>'+tr('Ще не знайдено')+'</b><small>'+esc(d.hint)+'</small></span></div></li>').join('')+'</ol>'+
      '<label>'+tr('Підказувати про місця поруч')+'<input type="checkbox"'+(hints?' checked':'')+'></label>')
    for(const b of dlg.querySelectorAll<HTMLButtonElement>('li button'))b.onclick=()=>{
      const d=discoveries.find(d=>d.id===b.dataset.id)!
      story(d,()=>list(d.id))
    }
    const box=dlg.querySelector('input')!
    box.onchange=()=>{
      hints=box.checked
      if(!hints){marks=[];ask=0;telemetry?.used('off','finds')}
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
  ui.openFinds=()=>{telemetry?.used('open','finds');list()}

  // A place never takes the key from a person, a portal, a bus, the player's own
  // car, a tram to drive, or a rod, ball and other small thing already at hand.
  const taken=()=>ui.pastimes?.holding!==undefined||!!ui.pastimes?.look(p)?.first
  const near=()=>ask>0&&!busy()&&Math.abs(p.speed)<2.5&&(p.drive||!p.byCar&&!p.nearbyCar?.()&&!p.nearbyTram?.()&&!taken())?find.here:undefined
  ui.talk={
    get offer(){
      const first=talk?.offer
      if(first)return first
      const d=near()
      return d&&tr('Історія місця · ')+d.title
    },
    use(){
      const d=talk?.offer?undefined:near()
      if(d)story(d)
      else talk?.use()
    }
  }
  ui.atlas.unknown=()=>marks
  function visit(d:Discovery){
    const first=book.find(d.id)
    if(first)telemetry?.used('find',d.id)
    if(!hints)return
    ask=book.entry(d.id)?.read?0:offered
    if(!first)return
    chip.dataset.id=d.id
    chip.innerHTML=icon('eye')+'<span><small>'+tr('Нове місце')+' · '+count()+tr(' з ')+total+'</small><b>'+esc(d.title)+'</b></span>'
    said.textContent=tr('Нове місце')+': '+d.title
    card=shown
  }
  return {
    frame(dt:number){
      if(ui.paused||ui.photo.active||ui.overlook.active){if(!chip.hidden)chip.hidden=true;return}
      // A task or the first lesson has the screen for itself. The place waits for the next visit.
      const taken=busy()||document.body.classList.contains('learning')
      if(taken){find.leave();ask=0;card=0}
      card=Math.max(0,card-dt)
      if(chip.hidden!==!card)chip.hidden=!card
      since+=dt
      if(since<every)return
      const step=since
      since=0
      if(ask&&Math.abs(p.speed)<2.5)ask=Math.max(0,ask-step)
      if(taken||p.inClub||p.y-p.world.ground(p.x,p.z,p.y)>above){find.leave();marks=[];return}
      const d=find.step(p.x,p.z,step)
      if(d)visit(d)
      // The little map covers 114 metres around the player.
      marks=hints?discoveries.flatMap(d=>{
        if(book.has(d.id))return []
        const c=closest(d,p.x,p.z)
        return c.d<130?[c.p]:[]
      }):[]
    }
  }
}

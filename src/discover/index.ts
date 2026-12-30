import {english,tr} from '../i18n.ts'
import {icon} from '../controlIcons.ts'
import {telemetry} from '../telemetry.ts'
import type {Player} from '../motion.ts'
import type {Point} from '../types.ts'
import {album,found} from '../album.ts'
import type {Place} from '../types.ts'
import {diary} from './diary.ts'
import {closest,finder} from './finder.ts'
import {discoveries,kinds,type Discovery} from './places.ts'
import {rough} from './rough.ts'
import {style} from './style.ts'

interface Panel{
  pastimes?:{holding?:string|number;look(p:Player):{first?:boolean}|undefined}
  player:Player
  paused:boolean
  last:number
  touch:boolean
  photo:{readonly active:boolean}
  overlook:{readonly active:boolean}
  atlas:{goal:Point|undefined;unknown?:()=>readonly Point[];finds?:()=>Place[];vague?:()=>readonly {p:Point;r:number;hint:string}[]}
  mapFinds?:(id?:string)=>void
  talk?:{readonly offer:string|undefined;use():void}
  openFinds?:()=>void
  release():void
}
const every=.2
// Seconds the card stays, and seconds of standing by a place that E opens its story.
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
const sort=(d:Shot)=>d.kind?kinds[d.kind]:tr('Фотоальбом')
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')

// Places tell their story to whoever comes by. Nothing here sets a task, pays or
// blocks the way: a player who ignores the card never has to touch it.
export function discover(ui:Panel,busy:()=>boolean){
  const p=ui.player,book=diary(()=>localStorage),find=finder(discoveries),talk=ui.talk
  let taken=new Set(found())
  const total=pages.length,known=(id:string)=>book.has(id)||taken.has(id),count=()=>pages.filter(d=>known(d.id)).length
  let hints=true,since=0,card=0,ask=0,marks:Point[]=[],shooting=false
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
  function story(d:Shot,back?:()=>void){
    book.read(d.id);ask=0
    telemetry?.used('story',d.id)
    const entry=book.entry(d.id)
    page(d.title,sort(d),d.story.map(t=>'<p>'+esc(t)+'</p>').join('')+
      '<p class="source">'+(d.source?tr('Джерело')+': '+d.source.map(([name,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>').join(', ')+'<br>':'')+
      (entry?tr('Ви тут уперше')+': '+new Date(entry.at).toLocaleDateString(english?'en-GB':'uk-UA')+'<br>':'')+(taken.has(d.id)?tr('Є у фотоальбомі')+' ★':album.some(f=>f.id===d.id)?tr('Для фотоальбому: знайдіть це у фоторежимі'):'')+'</p>'+
      '<div class="acts"><button type="button" class="all">'+icon('back')+tr('Мої відкриття')+'</button>'+(d.at.length?'<button type="button" class="see">'+icon('map')+tr('На мапі')+'</button><button type="button" class="way">'+icon('turn')+tr('Показати дорогу')+'</button>':'')+'</div>',back)
    dlg.querySelector<HTMLButtonElement>('.all')!.onclick=()=>list(d.id)
    const see=dlg.querySelector<HTMLButtonElement>('.see'),way=dlg.querySelector<HTMLButtonElement>('.way')
    if(see)see.onclick=()=>{dlg.close();ui.mapFinds?.(pin+d.id)}
    if(way)way.onclick=()=>{
      ui.atlas.goal=closest(d,p.x,p.z).p
      dlg.close()
    }
    dlg.querySelector<HTMLElement>('.close')!.focus()
  }
  function list(from?:string){
    taken=new Set(found())
    const n=count(),rest=pages.filter(d=>!known(d.id)),secret=rest.filter(d=>d.hidden).length
    page(tr('Мої відкриття'),n+tr(' з ')+total,
      '<p>'+(n===total?tr('Ви знайшли всі місця. Гарно знаєте місто!'):tr('Місця відкриваються самі, коли ви проходите чи проїжджаєте поруч. Поспішати нікуди.'))+'</p>'+
      (book.saved?'':'<p>'+tr('Браузер не зберігає дані цієї сторінки. Відкриття зникнуть, коли її закриєте.')+'</p>')+
      '<div class="acts"><button type="button" class="see">'+icon('map')+tr('Мапа відкриттів')+'</button></div>'+
      '<ol>'+pages.filter(d=>!d.hidden||known(d.id)||secret===rest.length).map(d=>known(d.id)
        ?'<li><button type="button" data-id="'+d.id+'">'+icon('eye')+'<span><b>'+esc(d.title)+'</b><small>'+sort(d)+(taken.has(d.id)?' · ★':'')+'</small></span></button></li>'
        :'<li><div><i aria-hidden="true">?</i><span><b>'+tr('Ще не знайдено')+'</b><small>'+esc(d.hint)+(d.kind?'':' '+tr('Шукайте у фоторежимі.'))+'</small></span></div></li>').join('')+'</ol>'+
      (secret&&secret<rest.length?'<p class="source">'+tr('Прихованих місць лишилося: ')+secret+'. '+tr('Підказки до них з’являться, коли знайдете решту.')+'</p>':'')+
      '<label>'+tr('Підказувати про місця поруч')+'<input type="checkbox"'+(hints?' checked':'')+'></label>')
    for(const b of dlg.querySelectorAll<HTMLButtonElement>('li button'))b.onclick=()=>{
      const d=pages.find(d=>d.id===b.dataset.id)!
      story(d,()=>list(d.id))
    }
    dlg.querySelector<HTMLButtonElement>('.see')!.onclick=()=>{dlg.close();ui.mapFinds?.()}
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
  const handy=()=>ui.pastimes?.holding!==undefined||!!ui.pastimes?.look(p)?.first
  const near=()=>ask>0&&!busy()&&Math.abs(p.speed)<2.5&&(p.drive||!p.byCar&&!p.nearbyCar?.()&&!p.nearbyTram?.()&&!handy())?find.here:undefined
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
  ui.atlas.finds=()=>{
    taken=new Set(found())
    return pages.filter(d=>d.at.length&&known(d.id)).map(d=>{
      const [x,z]=d.at[d.at.length>>1]
      return {id:pin+d.id,name:d.title,current:sort(d)+(taken.has(d.id)?' · ★':''),p:[x,z],target:[x,z],note:d.story.join(' ')}
    })
  }
  ui.atlas.vague=()=>hints?pages.filter(d=>d.at.length&&!d.hidden&&!known(d.id)).map(d=>({...rough(d),hint:d.hint})):[]
  function visit(d:Discovery){
    const seen=taken.has(d.id),first=book.find(d.id)&&!seen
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
      if(ui.photo.active)shooting=true
      else if(shooting){shooting=false;taken=new Set(found())}
      if(ui.paused||ui.photo.active||ui.overlook.active){if(!chip.hidden)chip.hidden=true;return}
      // A task or the first lesson has the screen for itself. The place waits for the next visit.
      const held=busy()||document.body.classList.contains('learning')
      if(held){find.leave();ask=0;card=0}
      card=Math.max(0,card-dt)
      if(chip.hidden!==!card)chip.hidden=!card
      since+=dt
      if(since<every)return
      const step=since
      since=0
      if(ask&&Math.abs(p.speed)<2.5)ask=Math.max(0,ask-step)
      if(held||p.inClub||p.y-p.world.ground(p.x,p.z,p.y)>above){find.leave();marks=[];return}
      const d=find.step(p.x,p.z,step)
      if(d)visit(d)
      // The little map covers 114 metres around the player.
      marks=hints?discoveries.flatMap(d=>{
        if(d.hidden||known(d.id))return []
        const c=closest(d,p.x,p.z)
        return c.d<130?[c.p]:[]
      }):[]
    }
  }
}

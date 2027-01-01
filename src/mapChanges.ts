import {tr} from './i18n.ts'
import type {Atlas} from './map.ts'
import type {Point} from './types.ts'

type Entry={date:string,id:string,text:string,photo?:string,points:Point[]}
type Pin={p:Point,entry:Entry}
type Group={p:Point,pins:Pin[]}
declare const OFFLINE_MAP_CHANGES:Entry[]

export function recentChanges(entries:Entry[],days:number,previous:Set<string>,now=new Date()){
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv'}).format(now)
  const since=Date.parse(today)-(days-1)*86400000
  return entries.filter(e=>e.date<=today&&(days?Date.parse(e.date)>=since:!previous.has(e.id)))
}

// Keep a real point as the anchor. Panning alone must not reshuffle groups.
export function groupChanges(pins:Pin[],zoom:number){
  const groups:Group[]=[]
  for(const pin of pins){
    const [x,z]=pin.p
    const group=groups.find(g=>Math.hypot(x-g.p[0],z-g.p[1])*zoom<38)
    if(group)group.pins.push(pin)
    else groups.push({p:pin.p,pins:[pin]})
  }
  return groups
}

function stored(key:string){
  try{return new Set<string>(JSON.parse(localStorage.getItem(key)??'[]'))}catch{return new Set<string>()}
}
function save(key:string,ids:Set<string>){
  try{localStorage.setItem(key,JSON.stringify([...ids]))}catch{/* Private browsing */}
}

export function mapChanges(atlas:Atlas,dialog:HTMLDialogElement,travel:(p:Point)=>void,cancel:()=>void,used:(action:string)=>void){
  const toggle=document.createElement('button')
  toggle.id='mapNews'
  toggle.setAttribute('aria-pressed','false')
  toggle.textContent=tr('Що нового')
  atlas.map.parentElement!.append(toggle)
  const panel=document.createElement('section')
  panel.id='newsPanel'
  panel.innerHTML=`<header><select aria-label="${tr('Період оновлень')}">
    <option value="0">${tr('Від останнього візиту')}</option><option value="1">${tr('Сьогодні')}</option>
    <option value="7" selected>${tr('7 днів')}</option><option value="30">${tr('30 днів')}</option>
    </select></header>
    <div role="status"></div><div class="newsList"></div>`
  dialog.append(panel)
  const header=dialog.querySelector('aside header')!
  const closeButton=header.querySelector('button.close')!
  const period=panel.querySelector('select')!,status=panel.querySelector<HTMLElement>('[role=status]')!
  const list=panel.querySelector<HTMLElement>('.newsList')!
  const previous=stored('zp-map-visit'),seen=stored('zp-map-read')
  let entries:Entry[]|undefined,loading=false,pins:Pin[]=[],groups:Group[]=[],selected:Pin|undefined
  const count=(rows:Pin[])=>new Set(rows.map(row=>String(row.p))).size
  let groupZoom=0
  function draw(g:CanvasRenderingContext2D,k:number){
    if(k!==groupZoom){groups=groupChanges(pins,k);groupZoom=k}
    g.save()
    g.textAlign='center';g.textBaseline='middle';g.font='bold 13px system-ui'
    for(const {p,pins:rows} of groups){
      g.save();g.translate(...p);g.scale(1/k,1/k)
      const active=selected&&rows.includes(selected)
      g.beginPath();g.arc(0,0,rows.length>1?16:12,0,Math.PI*2)
      g.fillStyle=active?'#ffd06a':rows.every(row=>seen.has(row.entry.id))?'#a4b7bd':'#76f3d2'
      g.fill();g.lineWidth=active?3:2;g.strokeStyle=active?'#fff':'#102631';g.stroke()
      g.fillStyle='#102631';g.fillText(rows.length===1?'✦':String(rows.length),0,0)
      g.restore()
    }
    g.restore()
  }
  function show(rows:Pin[]){
    list.replaceChildren()
    if(rows!==pins){
      const back=document.createElement('button')
      back.textContent='← '+tr('Усі оновлення')
      back.onclick=()=>{cancel();selected=undefined;show(pins);atlas.fit();atlas.render()}
      list.append(back)
    }
    for(const row of rows){
      const {entry,p}=row
      const item=document.createElement('button')
      item.className='newsItem'
      item.setAttribute('aria-current',String(row===selected))
      const date=document.createElement('small')
      date.textContent=(seen.has(entry.id)?'':'● ')+entry.date.split('-').reverse().join('.')
      item.append(date,entry.text)
      item.onclick=()=>choose(row)
      list.append(item)
      if(row!==selected)continue
      const go=document.createElement('button')
      go.className='newsGo';go.textContent=tr('Перейти')
      go.onclick=()=>travel(p)
      list.append(go)
      if(entry.photo){
        const photo=new Image()
        photo.alt=tr('Фото оновлення')
        photo.onerror=()=>photo.remove()
        photo.src=entry.photo
        list.append(photo)
      }
    }
    list.scrollTop=0
  }
  function choose(row:Pin){
    cancel()
    selected=row
    seen.add(row.entry.id);save('zp-map-read',seen)
    used('card')
    ;[atlas.cx,atlas.cz]=row.p
    atlas.zoom=Math.max(atlas.zoom,1)
    show([row,...pins.filter(other=>other!==row&&String(other.p)===String(row.p))])
    atlas.render()
  }
  function filter(){
    cancel();selected=undefined
    groupZoom=0
    pins=recentChanges(entries??[],Number(period.value),previous).flatMap(entry=>entry.points.map(p=>({entry,p})))
    if(entries)toggle.textContent=tr('Що нового')+' · '+count(pins)
    status.textContent=!entries?loading?tr('Завантаження…'):tr('Не вдалося завантажити оновлення'):
      pins.length?tr('Оновлені місця')+' · '+count(pins):tr('За цей період оновлень немає')
    show(pins)
    atlas.fit();atlas.render()
  }
  async function load(){
    if(entries||loading)return
    loading=true
    try{
      if(typeof OFFLINE_MAP_CHANGES!=='undefined')entries=OFFLINE_MAP_CHANGES
      else{
        const res=await fetch('/zp/changelog/map.json')
        if(!res.ok)throw Error()
        entries=await res.json() as Entry[]
      }
      save('zp-map-visit',new Set(entries.map(e=>e.id)))
      const week=recentChanges(entries,7,previous)
      toggle.textContent=tr('Що нового')+' · '+new Set(week.flatMap(e=>e.points.map(String))).size
      toggle.classList.toggle('fresh',!atlas.news&&week.some(e=>!previous.has(e.id)))
    }catch{entries=undefined;used('load-error')}
    loading=false
    if(atlas.news)filter()
  }
  function close(){
    if(!atlas.news)return
    cancel();atlas.news=undefined
    header.append(closeButton)
    dialog.classList.remove('news')
    toggle.setAttribute('aria-pressed','false')
    list.replaceChildren()
    if(dialog.open){atlas.fit();atlas.render()}
  }
  toggle.onclick=()=>{
    if(atlas.news){close();return}
    used('open')
    panel.querySelector('header')!.append(closeButton)
    dialog.classList.add('news')
    toggle.classList.remove('fresh')
    toggle.setAttribute('aria-pressed','true')
    atlas.news=draw
    if(!entries&&!loading)void load()
    filter()
  }
  period.onchange=()=>{used('days-'+period.value);filter()}
  dialog.addEventListener('close',close)
  return {load,tap([x,z]:Point){
    if(!atlas.news)return false
    const hit=groups.find(g=>Math.hypot(x-g.p[0],z-g.p[1])*atlas.zoom<20)
    if(hit){
      if(count(hit.pins)===1)choose(hit.pins[0])
      else{
        cancel();selected=undefined
        ;[atlas.cx,atlas.cz]=hit.p
        atlas.zoom=Math.min(5,atlas.zoom*3)
        show(hit.pins);atlas.render()
      }
    }
    return true
  }}
}

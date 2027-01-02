import {closeMark,keyCap} from './cardKeys.ts'
import {icon} from './controlIcons.ts'
import {platform} from './fullscreen.ts'
import {tr} from './i18n.ts'
import {metres} from './navigation.ts'
import {keepSpot,seasonSpot,type Spot} from './season.ts'
import {telemetry} from './telemetry.ts'

export type ReleaseEntry={date:string;id:string;text:string;photo?:string;points?:[number,number][]}
export type ReleaseState={mode:'update'|'recap';urgent:boolean;entries:ReleaseEntry[];fallback:ReleaseEntry[]}
export interface ReleaseUi{
  paused:boolean
  last:number
  touch?:boolean
  player:{x:number;z:number}
  atlas?:{goal?:[number,number]}
  takeCar?:(index:number,coat:number)=>void
  prepareFlight?:()=>Promise<void>
  vessels?:{begin(kind:'boat'|'heli'|'stork',travel:(x:number,z:number)=>void):boolean}
  toast?:(text:string,ms?:number)=>void
  release():void
}

const telegramUrl='https://t.me/misto_ua_updates'
const changelogUrl='https://www.vltansky.com/zp/changelog/'
// Routine chat notices stay highlighted long enough to read or press Y, then fade into chat history.
const noticeHoldMs=16_000
const maxListed=30

function shortPreview(text:string){
  const clean=text.trim().replace(/\s+/g,' ')
  return clean.length>46?clean.slice(0,45)+'…':clean
}

function formatDate(iso:string){
  const parts=iso.split('-')
  return parts.length===3?parts[2]+'.'+parts[1]:iso
}

function visibleCard(selector:string){
  const node=document.querySelector<HTMLElement>(selector)
  if(!node||node.hidden)return false
  return node.checkVisibility?node.checkVisibility({visibilityProperty:true}):true
}

/** Whether another top-rail notification already owns the Y shortcut right now. */
export function otherNewsCardVisible(){
  return visibleCard('#event')||visibleCard('#voiceHint')||visibleCard('#fairHint')
}

function restoreSpot(ui?:ReleaseUi){
  if(!seasonSpot||!ui)return
  if(seasonSpot.car!==undefined)ui.takeCar?.(seasonSpot.car,seasonSpot.coat??0)
  if(seasonSpot.goal&&ui.atlas){
    ui.atlas.goal=seasonSpot.goal
    ui.toast?.(tr('Маршрут до оновлення прокладено'),3600)
  }
  if(seasonSpot.craft&&ui.prepareFlight){
    const craft=seasonSpot.craft
    void ui.prepareFlight().then(()=>{
      const goal=ui.atlas?.goal
      ui.vessels?.begin(craft,(x,z)=>{ui.player.x=x;ui.player.z=z})
      if(goal&&ui.atlas)ui.atlas.goal=goal
    }).catch(()=>{})
  }
}

export function releaseDialog(spot:()=>Spot,ui?:ReleaseUi){
  restoreSpot(ui)
  const uiRoot=document.getElementById('ui')
  if(!uiRoot)return
  const root=uiRoot
  const touch=ui?.touch??document.body.classList.contains('touchUi')
  const os=platform(navigator,touch)
  const shortcut=os==='touch'?'':os==='mac'?' (⌘R)':' (Ctrl+R)'

  // Compact chat-style fallback shown only when the chat log is hidden (solo, silenced, or 4001 outdated) or on touch.
  const rail=document.createElement('div')
  rail.id='release'
  rail.className='chatRelease'
  rail.setAttribute('role','status')
  rail.hidden=true
  ;(touch?document.getElementById('news')??root:document.getElementById('cityChat')??root).append(rail)

  const dlg=document.createElement('dialog')
  dlg.id='releaseDialog'
  dlg.setAttribute('aria-labelledby','releaseTitle')
  dlg.innerHTML=`<header><div><h2 id="releaseTitle">${tr('Вийшло оновлення')}</h2><p class="lead"></p></div>
    <button type="button" class="close" aria-label="${tr('Закрити')}">${icon('close')}</button></header>
    <div class="releaseBody"></div>
    <div class="releaseActions">
      <button type="button" class="releaseGo">${tr('Оновити гру')}${shortcut}</button>
      <div class="releaseLinks">
        <a class="releaseTg" href="${telegramUrl}" target="_blank" rel="noopener noreferrer">${icon('send')}<span>${tr('Журнал у Telegram')}</span></a>
        <a class="releaseAll" href="${changelogUrl}" target="_blank" rel="noopener noreferrer">${icon('news')}<span>${tr('Усі зміни')} ↗</span></a>
      </div>
    </div>`
  root.append(dlg)

  const extras=document.querySelector('#settings .extras')
  let menuBtn:HTMLButtonElement|undefined
  if(extras){
    menuBtn=document.createElement('button')
    menuBtn.id='updateMenu'
    menuBtn.type='button'
    menuBtn.hidden=true
    menuBtn.setAttribute('aria-haspopup','dialog')
    menuBtn.innerHTML=`${icon('news')}<span>${tr('Оновлення гри')}</span><em class="releaseBadge" hidden></em>`
    const install=extras.querySelector('#installMenu')
    if(install)extras.insertBefore(menuBtn,install)
    else extras.append(menuBtn)
  }

  const titleEl=dlg.querySelector<HTMLElement>('#releaseTitle')!
  const lead=dlg.querySelector<HTMLElement>('.lead')!
  const body=dlg.querySelector<HTMLElement>('.releaseBody')!
  const reloadBtn=dlg.querySelector<HTMLButtonElement>('.releaseGo')!
  const closeBtn=dlg.querySelector<HTMLButtonElement>('.close')!
  const tgLink=dlg.querySelector<HTMLAnchorElement>('.releaseTg')!
  const allLink=dlg.querySelector<HTMLAnchorElement>('.releaseAll')!
  const menuBadge=menuBtn?.querySelector<HTMLElement>('.releaseBadge')

  let state:ReleaseState={mode:'update',urgent:false,entries:[],fallback:[]}
  let available=false
  let hot=false
  let hideTimer=0
  let chatRow:HTMLElement|undefined

  function clearHot(){
    clearTimeout(hideTimer)
    hideTimer=0
    hot=false
    rail.hidden=true
    chatRow?.classList.add('old')
  }

  function reload(goal?:[number,number]){
    clearHot()
    const nextSpot=spot()
    keepSpot(goal?{...nextSpot,goal}:nextSpot)
    // The new page opens at once, without the starting gesture.
    try{sessionStorage.setItem('zp-retry','1')}catch{/* It asks for a gesture. */}
    telemetry?.used('release',goal?'reload-route':'reload')
    if(location.hash)history.replaceState(null,'',location.pathname+location.search)
    location.reload()
  }

  function routeTo(point:[number,number]){
    if(state.mode==='update'){
      reload(point)
      return
    }
    if(ui?.atlas)ui.atlas.goal=point
    telemetry?.used('release','route')
    close()
    const settings=document.getElementById('settings') as HTMLDialogElement|null
    if(settings?.open)settings.close()
    ui?.toast?.(tr('Маршрут до оновлення прокладено'),3600)
  }

  function buildNotice(target:HTMLElement,next:ReleaseState,dismissible:boolean){
    target.classList.toggle('urgent',next.urgent)
    const label=document.createElement('span')
    label.className='releaseLabel'
    const head=next.mode==='recap'?tr('Оновлено'):tr('Вийшло оновлення')
    const detail=next.entries.length===1?shortPreview(next.entries[0].text):
      next.entries.length>1?`${tr('Нових змін')}: ${next.entries.length}`:''
    label.textContent=detail?`${head} · ${detail}`:head

    const openBtn=document.createElement('button')
    openBtn.type='button'
    openBtn.className='releaseOpen'
    openBtn.innerHTML=tr('Що нового')+(touch?'':' <kbd>Y</kbd>')
    openBtn.onclick=()=>open('card')

    for(const type of ['pointerdown','mousedown','touchstart'])
      openBtn.addEventListener(type,e=>e.stopPropagation())

    target.replaceChildren(label,openBtn)

    if(next.urgent&&next.mode==='update'){
      const nowBtn=document.createElement('button')
      nowBtn.type='button'
      nowBtn.className='releaseNow'
      nowBtn.innerHTML=tr('Оновити')+keyCap('KeyB',touch)
      nowBtn.onclick=()=>reload()
      for(const type of ['pointerdown','mousedown','touchstart'])
        nowBtn.addEventListener(type,e=>e.stopPropagation())
      target.append(nowBtn)
    }

    if(dismissible){
      const x=document.createElement('button')
      x.type='button'
      x.className='releaseClose'
      x.setAttribute('aria-label',tr('Закрити'))
      x.innerHTML=closeMark(touch)
      x.onclick=()=>{telemetry?.used('release','dismiss');clearHot()}
      for(const type of ['pointerdown','mousedown','touchstart'])
        x.addEventListener(type,e=>e.stopPropagation())
      target.append(x)
    }
  }

  function renderEntries(rows:ReleaseEntry[],note?:string){
    body.replaceChildren()
    if(note){
      const p=document.createElement('p')
      p.className='releaseSub'
      p.textContent=note
      body.append(p)
    }
    if(!rows.length){
      const empty=document.createElement('p')
      empty.className='releaseEmpty'
      empty.textContent=tr('Оновіть сторінку, щоб перейти на нову версію. Ваше місце збережеться.')
      body.append(empty)
      return
    }
    const list=document.createElement('ul')
    list.className='releaseList'
    const here=ui?.player
    for(const entry of rows.slice(0,maxListed)){
      const li=document.createElement('li')
      const head=document.createElement('div')
      head.className='releaseRow'
      const time=document.createElement('time')
      time.dateTime=entry.date
      time.textContent=formatDate(entry.date)
      const text=document.createElement('span')
      text.textContent=entry.text
      head.append(time,text)
      li.append(head)
      if(entry.points?.length){
        const point=entry.points[0]
        const routeBtn=document.createElement('button')
        routeBtn.type='button'
        routeBtn.className='releaseRoute'
        const away=here?` · ${metres(Math.hypot(point[0]-here.x,point[1]-here.z))}`:''
        routeBtn.innerHTML=`${icon('map')}<span>${state.mode==='update'?tr('Оновити й маршрут'):tr('Маршрут')}${away}</span>`
        routeBtn.onclick=()=>routeTo(point)
        li.append(routeBtn)
      }
      if(entry.photo){
        const link=document.createElement('a')
        link.className='releasePhoto'
        link.href=entry.photo
        link.target='_blank'
        link.rel='noopener noreferrer'
        const img=new Image()
        img.loading='lazy'
        img.alt=tr('Фото оновлення')
        img.onerror=()=>link.remove()
        img.src=entry.photo
        link.append(img)
        li.append(link)
      }
      list.append(li)
    }
    body.append(list)
    if(rows.length>maxListed){
      const more=document.createElement('p')
      more.className='releaseMore'
      more.textContent=`${tr('Ще змін у журналі')}: ${rows.length-maxListed}`
      body.append(more)
    }
  }

  function renderDialog(){
    const recap=state.mode==='recap'
    titleEl.textContent=recap?tr('Що нового в місті'):tr('Вийшло оновлення')
    reloadBtn.hidden=recap
    if(recap){
      lead.textContent=tr('Оновлення від вашого останнього візиту')
      renderEntries(state.entries)
    }else if(state.entries.length){
      lead.textContent=tr('Що змінилося за цей час')
      renderEntries(state.entries)
    }else if(state.fallback.length){
      lead.textContent=tr('Вийшла нова версія гри з технічними покращеннями.')
      renderEntries(state.fallback,tr('Останні зміни в місті'))
    }else{
      lead.textContent=tr('Вийшла нова версія сайту')
      renderEntries([])
    }
  }

  function close(){
    if(dlg.open)dlg.close()
  }

  function open(source:'card'|'key'|'menu'){
    clearHot()
    renderDialog()
    if(dlg.open)return
    ui?.release()
    if(document.pointerLockElement)document.exitPointerLock()
    if(ui)ui.paused=true
    telemetry?.used('release','open-'+source)
    dlg.showModal()
    body.scrollTop=0
    ;(reloadBtn.hidden?closeBtn:reloadBtn).focus({preventScroll:true})
  }

  reloadBtn.onclick=()=>reload()
  closeBtn.onclick=close
  tgLink.onclick=()=>telemetry?.used('release','telegram')
  allLink.onclick=()=>telemetry?.used('release','changelog')
  if(menuBtn)menuBtn.onclick=()=>open('menu')

  dlg.onclose=()=>{
    if(ui){ui.paused=!!document.querySelector('dialog[open]');ui.last=0}
  }
  dlg.onclick=e=>{if(e.target===dlg)close()}
  // The game listens on window; Escape and typing inside the modal stay here.
  dlg.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();close()}
  }

  // Capture Y while an update/recap notice is active, and keep full spot/transport on keyboard refresh once an update is available.
  window.addEventListener('keydown',e=>{
    if(available&&!e.altKey&&!e.shiftKey&&!e.repeat&&!e.defaultPrevented&&
      (e.code==='F5'||(e.code==='KeyR'&&(e.ctrlKey||e.metaKey)))){
      e.preventDefault()
      reload()
      return
    }
    if(!hot||e.code!=='KeyY'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
    if(document.querySelector('dialog[open]')||otherNewsCardVisible())return
    if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable]'))return
    e.preventDefault()
    e.stopImmediatePropagation()
    open('key')
  },true)

  function setAvailable(next:ReleaseState){
    if(next.mode==='update')available=true
    state=next
    if(menuBtn&&next.mode==='update'){
      menuBtn.hidden=false
      if(menuBadge){
        menuBadge.hidden=!next.entries.length
        menuBadge.textContent=next.entries.length?`+${next.entries.length}`:''
      }
    }
    if(dlg.open)renderDialog()
  }

  function showNotice(next:ReleaseState){
    setAvailable(next)
    clearTimeout(hideTimer)
    hot=true

    const log=document.getElementById('cityLog')
    const inChat=!touch&&!!log&&!log.hidden
    if(inChat){
      rail.hidden=true
      chatRow?.remove()
      const row=document.createElement('div')
      row.className='chatSystem chatRelease'
      buildNotice(row,next,false)
      log.append(row)
      while(log.childElementCount>40)log.firstChild!.remove()
      log.scrollTop=log.scrollHeight
      chatRow=row
    }else{
      chatRow?.remove()
      chatRow=undefined
      const host=touch?document.getElementById('news')??root:document.getElementById('cityChat')??root
      if(rail.parentElement!==host)host.append(rail)
      buildNotice(rail,next,true)
      rail.hidden=false
    }

    hideTimer=next.urgent?0:window.setTimeout(clearHot,noticeHoldMs)
    telemetry?.used('release',next.mode==='recap'?'recap':next.urgent?'urgent':'notice')
  }

  return {setAvailable,showNotice,open:()=>open('menu'),reload,hideCard:clearHot}
}

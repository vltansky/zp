import {contributing} from './gameUrl.ts'
import {tr} from './i18n.ts'
import {plainKey} from './cardKeys.ts'
import {icon} from './controlIcons.ts'
import type {Controls} from './control.ts'
import type {Role} from './roleBadge.ts'
import {markRole,type Hud} from './cityHud.ts'
import {telemetry} from './telemetry.ts'
import {tagPicker,writeTags,type Person} from './chatTags.ts'
import {withTerms} from './termsGate.ts'

export function cityChat(ui:Controls,send:(text:string,retry:boolean)=>void,toggle:()=>void,report:(name:string,reportId?:string)=>boolean=()=>false,moderate:()=>void=()=>{},people:()=>Person[]=()=>[]){
  const panel=document.createElement('section')
  panel.id='cityChat'
  panel.innerHTML=`
    <div class="cityBar">
    <button id="chatToggle" class="touch" aria-label="${tr('Чат і гравці')}" aria-expanded="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 4v-4a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2Z M8 9h8 M8 13h5"/></svg></button>
    <span id="cityStatus" role="status"><i></i><b></b><small id="cityName"></small></span>
    <button id="speak">${tr('Чат')} <kbd>T</kbd></button><button id="silence" aria-label="${tr('Сховати чат')}">${tr('Сховати')}</button>${ui.touch?'':'<kbd>[</kbd>'}
    <button id="moderate" hidden>${tr('Гравці')}</button><button id="connection"></button></div>
    <div id="cityLog" role="log"></div>
    <div id="chatRestores"></div>
    <div id="quickChat" hidden>${['Привіт!','Дякую','Їдь за мною','Підвези'].map(p=>'<button type="button">'+tr(p)+'</button>').join('')}</div>
    <form hidden><button type="button" id="tagPlayer"></button><input id="message" aria-label="${tr('Усім')}" placeholder="${tr('Усім')}" autocomplete="off" dir="auto">
    <button>${tr('Надіслати')}</button><button type="button" id="cancelChat">Esc</button></form>
    <output></output>`
  document.getElementById('ui')!.append(panel)
  // The chat button and the online count stand first in the corner bar. A phone
  // shows at most two fresh messages under the minimap, and they never take touches.
  const dock=document.createElement('div')
  dock.id='phoneChat'
  dock.hidden=true
  dock.innerHTML=`<div class="phoneChatRow"><button type="button" id="phoneModerate" hidden>${tr('Гравці')}</button></div><div id="phoneFeed" aria-hidden="true"></div>`
  if(ui.touch)document.getElementById('news')!.append(dock)
  const barChat=document.createElement('button'),barRoom=document.createElement('button')
  barChat.id='barChat';barChat.hidden=true;barChat.title=tr('Чат');barChat.setAttribute('aria-label',tr('Чат'))
  barChat.innerHTML=icon('chat')+'<kbd>T</kbd>'
  barRoom.id='barRoom';barRoom.hidden=true;barRoom.setAttribute('aria-haspopup','true');barRoom.setAttribute('aria-expanded','false')
  barRoom.innerHTML='<i></i><b></b><kbd>Tab</kbd>'
  const bar=document.getElementById('bar')
  bar?.prepend(barChat,barRoom)
  const feed=dock.querySelector<HTMLElement>('#phoneFeed')!
  const quick=panel.querySelector<HTMLElement>('#quickChat')!
  const form=panel.querySelector('form')!,input=panel.querySelector('input')!,notice=panel.querySelector('output')!
  const button=(id:string)=>panel.querySelector<HTMLButtonElement>('#'+id)!
  const tags=tagPicker(input,button('tagPlayer'),()=>people().filter(p=>!muted.has(p.name)))
  form.after(tags.list)
  const log=panel.querySelector<HTMLElement>('#cityLog')!
  let onMute:(name:string)=>void=()=>{}
  const muted=new Set<string>(),lines=new Map<string,string>(),expires=new Map<string,number>()
  const restores=panel.querySelector<HTMLElement>('#chatRestores')!
  // Keep the draft focused so a tap does not dismiss the phone keyboard.
  restores.onmousedown=e=>e.preventDefault()
  function muteSender(name:string,label:string){
    if(muted.has(name))return
    muted.add(name)
    onMute(name)
    telemetry?.used('chat','mute')
    const restore=document.createElement('button')
    restore.textContent=tr('Увімкнути повідомлення')+' · '+label
    restore.onclick=()=>{
      // Voice also checks its own mute list when the shared chat block changes.
      muted.delete(name)
      onMute(name)
      restore.remove()
      telemetry?.used('chat','unmute')
      ui.toast(label+tr(' · повідомлення ввімкнено'))
      input.focus()
    }
    restores.append(restore)
  }
  let pending=false,uncertain=false,available=false,silent=false,relock=false,online=false
  if(ui.touch)button('cancelChat').textContent=tr('Закрити')
  const lineIds=new Map<string,string>()
  function clearLine(name:string){
    lineIds.delete(name)
    clearTimeout(expires.get(name))
    expires.delete(name)
    lines.delete(name)
  }
  // A late confirmation can clear only the original draft, never a subsequent edit.
  input.oninput=()=>{uncertain=false;notice.value=''}
  // The keyboard shrinks the visual viewport on phones; the open panel sits on
  // its bottom edge. Only the panel moves, the canvas keeps its size.
  const view=window.visualViewport
  function place(){
    if(!view||form.hidden)return
    // Keep the latest line in sight as the keyboard opens, unless reading older messages.
    const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<=1
    const covered=Math.max(0,innerHeight-view.height-view.offsetTop)
    // In a shallow landscape viewport leave room for the editor and at least one line.
    quick.hidden=view.height<220
    panel.style.setProperty('--kb',covered+'px')
    panel.style.setProperty('--vvh',view.height+'px')
    panel.style.setProperty('--vvt',view.offsetTop+'px')
    if(atEnd)log.scrollTop=log.scrollHeight
  }
  function watch(on:boolean){
    if(!view||!ui.touch)return
    view.removeEventListener('resize',place)
    view.removeEventListener('scroll',place)
    if(on){
      view.addEventListener('resize',place)
      view.addEventListener('scroll',place)
      place()
    }else for(const p of ['--kb','--vvh','--vvt'])panel.style.removeProperty(p)
  }
  function close(discard=true){
    if(form.hidden)return
    form.hidden=true
    tags.close()
    quick.hidden=true
    panel.classList.remove('writing')
    watch(false)
    if(ui.touch)chatToggle.setAttribute('aria-expanded','false')
    if(discard){uncertain=false;input.value='';notice.value=''}
    input.blur()
    if(relock&&document.hasFocus())document.getElementById('game')?.requestPointerLock?.()?.catch(()=>{})
    relock=false
  }
  function open(mention=''){
    if(ui.paused||document.querySelector('dialog[open],#loading'))return
    document.body.classList.remove('clean')
    if(!available){ui.toast(tr('Чат недоступний'));return}
    if(pending){ui.toast(tr('Очікуємо підтвердження'));return}
    withTerms('chat',locked=>{write(locked);if(mention)tags.mention(mention)},ui)
  }
  function write(locked:boolean){
    if(silent)button('silence').click()
    ui.release()
    relock=locked
    if(document.pointerLockElement)document.exitPointerLock()
    chatToggle.setAttribute('aria-expanded','true')
    panel.classList.add('writing')
    form.hidden=false
    quick.hidden=!ui.touch
    watch(true)
    telemetry?.used('open','chat')
    log.scrollTop=log.scrollHeight
    input.focus()
  }
  const chatToggle=button('chatToggle')
  if(ui.touch){
    const menu=document.getElementById('chatMenu')!
    menu.hidden=false
    telemetry?.expose(menu,'chat')
  }
  // The corner button is the one players see; the old panel button stays transparent until used.
  telemetry?.expose(barChat,'chat')
  chatToggle.onclick=()=>{
    const expanded=chatToggle.getAttribute('aria-expanded')!=='true'
    chatToggle.setAttribute('aria-expanded',String(expanded))
    if(!expanded)close(false)
  }
  // A clicked button keeps the focus, and the handbrake (Space) would press it
  // again and take the player out of the city. Keyboard presses have no detail.
  for(const row of [dock,bar])row?.addEventListener('click',e=>{
    const pressed=(e.target as Element).closest('button')
    if(e.detail&&pressed===document.activeElement)pressed?.blur()
  })
  button('connection').onclick=toggle
  button('speak').onclick=()=>open()
  const adminButtons=[button('moderate'),dock.querySelector<HTMLButtonElement>('#phoneModerate')!]
  for(const b of adminButtons)b.onclick=()=>{close(false);moderate()}
  button('cancelChat').onclick=()=>close()
  button('silence').onclick=()=>{
    silent=!silent
    close(false)
    log.hidden=silent
    button('silence').textContent=silent?tr('Показати'):tr('Сховати')
    for(const key of lines.keys())clearLine(key)
    if(silent)feed.replaceChildren()
  }
  function submit(text:string){
    if(form.hidden||pending)return
    if(!text)return close()
    if([...text].length>140||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(text)){
      notice.value=tr('До 140 символів без керівних знаків')
      return
    }
    if(!available){notice.value=tr('Немає зв’язку');return}
    // Keep the exact input until the relay confirms the trimmed wire text.
    pending=true
    close(false)
    notice.value=tr('Надсилання…')
    send(text,uncertain)
    telemetry?.used('chat') // Legacy submit intent, including unconfirmed attempts.
  }
  form.onsubmit=e=>{
    e.preventDefault()
    submit(input.value.trim())
  }
  // Quick phrases go through the same send: length, rate limit, filter and reports.
  for(const b of quick.querySelectorAll('button'))b.onclick=()=>{
    uncertain=false
    submit(b.textContent!.trim())
  }
  // Phone dock.
  const room=()=>document.getElementById('roomList')!
  function showRoom(show:boolean){
    if(show)ui.showRoom?.()
    else room().hidden=true
    barRoom.setAttribute('aria-expanded',String(show))
  }
  barChat.onclick=()=>{showRoom(false);open()}
  barRoom.onclick=()=>showRoom(room().hasAttribute("hidden"))
  // A tap anywhere else puts the player list away.
  window.addEventListener('pointerdown',e=>{
    if(!room().hidden&&!room().contains(e.target as Node)&&!barRoom.contains(e.target as Node))showRoom(false)
  },true)
  function peek(name:string,label:string,text:string,known:readonly Person[],reportId?:string){
    if(!ui.touch||silent)return
    const row=document.createElement('div')
    row.dataset.sender=name
    row.dataset.text=text
    if(reportId)row.dataset.reportId=reportId
    const who=document.createElement('b'),what=document.createElement('span')
    who.textContent=label
    if(writeTags(what,text,known))row.classList.add('tagged')
    row.append(who,what)
    feed.append(row)
    while(feed.childElementCount>2)feed.firstChild!.remove()
    setTimeout(()=>row.classList.add('fading'),9500)
    setTimeout(()=>row.remove(),10500)
  }
  // Capture precedes the game's global shortcuts, including Escape and map jumps.
  window.addEventListener('keydown',e=>{
    if(form.hidden){
      if(e.code==='BracketLeft'&&!ui.touch&&available&&!ui.paused&&plainKey(e)){
        e.stopImmediatePropagation()
        button('silence').click()
        ui.toast(silent?tr('Чат сховано. Клавіша [ поверне його'):tr('Чат знову на екрані'))
        return
      }
      if(e.code!=='KeyT'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||ui.paused||e.isComposing||
        (e.target as HTMLElement)?.matches?.('input,textarea,select,[contenteditable]'))return
      e.stopImmediatePropagation()
      e.preventDefault()
      open()
    }else{
      e.stopImmediatePropagation()
      if(e.isComposing||restores.contains(e.target as Node)&&e.key==='Enter')return
      if(tags.key(e.key)){e.preventDefault();return}
      if(e.key==='Escape'){e.preventDefault();close()}
      if(e.key==='Enter'){e.preventDefault();if(!e.repeat)form.requestSubmit()}
    }
  },true)
  for(const type of ['pointerdown','mousemove','pointermove','wheel','click']){
    window.addEventListener(type,e=>{
      if(!form.hidden&&!panel.contains(e.target as Node)){e.stopImmediatePropagation();e.preventDefault()}
    },{capture:true,passive:false})
  }
  window.addEventListener('blur',()=>{relock=false;close(false)})
  function finish(failure='',unknown=false){
    if(!pending&&!uncertain)return
    pending=false
    uncertain=unknown
    if(!failure)input.value=''
    notice.value=failure
  }
  function append(name:string,text:string,self:boolean,label=name,reportable=false,role?:Role,reportId?:string){
    if(silent||muted.has(name))return
    const row=document.createElement('div'),sender=document.createElement('button')
    row.dataset.sender=name
    row.dataset.text=text
    if(reportId)row.dataset.reportId=reportId
    sender.textContent=label
    markRole(sender,role)
    sender.disabled=self
    sender.title=self?tr('Ви'):tr('Згадати гравця')
    // Keep the focus in the field, or a phone hides its keyboard.
    sender.onmousedown=e=>e.preventDefault()
    sender.onclick=()=>{
      // The player may have changed the nickname since this message.
      const who=people().find(p=>p.name===name)?.label??label
      telemetry?.used('chat','mention')
      if(form.hidden)open(who)
      else tags.mention(who)
    }
    const message=document.createElement('bdi')
    // Your own words can hold your name, but they do not call you.
    const known=people(),called=writeTags(message,text,known)&&!self
    if(called){
      row.classList.add('tagged')
      if(form.hidden)ui.toast(label+tr(' згадує вас у чаті'),4200)
    }
    row.append(sender,' ',message)
    if(reportable&&!self){
      const flag=document.createElement('button')
      flag.className='report'
      flag.textContent='⚑'
      flag.title=reportId?tr('Надіслати повідомлення на перевірку'):tr('Поскаржитися')
      flag.setAttribute('aria-label',flag.title)
      flag.onclick=()=>{
        if(!report(name,reportId))return ui.toast(tr('Немає зв’язку'))
        muteSender(name,label)
        clearLine(name)
        for(const item of log.querySelectorAll('div'))if(item.dataset.sender===name)item.remove()
        for(const item of [...feed.children])if((item as HTMLElement).dataset.sender===name)item.remove()
        ui.toast(label+tr(' · скаргу надіслано, повідомлення вимкнено'))
      }
      row.append(' ',flag)
    }
    log.append(row)
    if(log.childElementCount>40)log.firstChild!.remove()
    log.scrollTop=log.scrollHeight
    setTimeout(()=>row.classList.add('old'),called?30000:12000)
    clearLine(name)
    lines.set(name,text)
    if(reportId)lineIds.set(name,reportId)
    expires.set(name,window.setTimeout(()=>clearLine(name),5000))
    if(!self)peek(name,label,text,known,reportId)
  }
  // Local notices only: never sent to the relay or shown as a player's speech bubble.
  // A notice appears on connection, then once in `every` rounds of five minutes. `at` starts it that many rounds later.
  // The alpha notice comes last: a phone on its side shows only the last line.
  const systemNotices:{every:number,at?:number,hold:number,prefix:string,href?:string,text?:string}[]=[
    {every:4,hold:12000,prefix:tr('Спільнота:'),href:'https://t.me/misto_ua_official',text:'t.me/misto_ua_official'},
    {every:4,at:2,hold:12000,prefix:tr('Вайбкодите? Долучайтеся:'),href:contributing,text:'github.com/vltansky/zp'},
    {every:1,hold:16000,prefix:tr('Це альфа-версія! Всі ідеї та претензії щодо локацій бажано висловлювати через внутрішню ігрову кнопку "I" прив\'язкою по місцевості')}
  ]
  const systemEvery=5*60*1000
  let systemSession=false,systemConnected=false,systemDue=0,systemRound=0,systemTimer=0,systemRestore=false
  let systemRows:{item:typeof systemNotices[number],row:HTMLElement}[]=[]
  function systemPeek(){
    for(const {item,row} of systemRows){
      row.classList.remove('old')
      window.setTimeout(()=>row.classList.add('old'),item.hold)
    }
    if(!ui.touch||silent)return
    for(const {item} of systemRows){
      const row=document.createElement('div'),text=document.createElement('span')
      row.className='chatSystem'
      text.textContent=item.prefix
      if(item.text){
        const url=document.createElement('span')
        url.className='chatSystemUrl'
        url.textContent=item.text
        text.append(' ',url)
      }else row.classList.add('chatNotice')
      row.append(text)
      feed.append(row)
      while(feed.childElementCount>2)feed.firstChild!.remove()
      setTimeout(()=>row.classList.add('fading'),item.hold-2500)
      setTimeout(()=>row.remove(),item.hold-1500)
    }
  }
  function showSystem(){
    systemRows=[]
    // One copy of the long notice is enough: repeats must not push players' messages out.
    for(const row of [...log.querySelectorAll('.chatNotice')])row.remove()
    for(const item of systemNotices){
      if(systemRound%item.every!==(item.at??0))continue
      const row=document.createElement('div')
      row.className='chatSystem'
      row.append(item.prefix)
      if(item.href){
        const link=document.createElement('a')
        link.href=item.href
        link.target='_blank'
        link.rel='noopener noreferrer'
        link.textContent=item.text!
        for(const type of ['pointerdown','mousedown','touchstart'])link.addEventListener(type,e=>e.stopPropagation())
        row.append(' ',link)
      }else row.classList.add('chatNotice')
      log.append(row)
      systemRows.push({item,row})
      while(log.childElementCount>40)log.firstChild!.remove()
    }
    log.scrollTop=log.scrollHeight
    systemPeek()
  }
  let revealTimer=0,revealStart=0
  function revealSystem(){
    clearTimeout(revealTimer)
    revealTimer=0
    if(!revealStart)return
    const now=Date.now()
    if(document.getElementById('loading'))revealStart=now
    const camera=!!ui.arriving?.()&&now-revealStart<5000
    if(document.getElementById('loading')||ui.arrivalOpen?.()||camera){
      revealTimer=window.setTimeout(revealSystem,400)
      return
    }
    if(!systemConnected){
      revealTimer=window.setTimeout(revealSystem,400)
      return
    }
    revealStart=0
    if(!systemRows.some(({row})=>log.contains(row)))return
    for(const row of [...feed.querySelectorAll('.chatSystem')])row.remove()
    systemPeek()
  }
  function systemTick(){
    clearTimeout(systemTimer)
    systemTimer=0
    if(!systemConnected)return
    const now=Date.now()
    if(systemDue&&now<systemDue){
      systemTimer=window.setTimeout(systemTick,systemDue-now)
      return
    }
    const initial=!systemDue
    if(initial)systemRound=0
    showSystem()
    systemRound++
    // Keep the notice in history immediately, and renew its short display once
    // the player has finished loading and choosing a car.
    if(initial&&(document.getElementById('loading')||ui.arrivalOpen?.()||ui.arriving?.())){
      revealStart=Date.now()
      revealSystem()
    }
    systemDue=Date.now()+systemEvery
    systemTimer=window.setTimeout(systemTick,systemEvery)
  }
  function system(state:'connected'|'paused'|'ended'){
    if(state==='connected'){
      if(systemConnected&&!systemRestore)return
      systemConnected=true
      systemSession=true
      if(systemRestore)systemDue=0
      systemRestore=false
      systemTick()
      return
    }
    systemConnected=false
    clearTimeout(systemTimer)
    systemTimer=0
    if(state==='ended'&&systemSession){
      clearTimeout(revealTimer)
      revealTimer=0
      revealStart=0
      systemSession=false
      systemDue=0
      systemRows=[]
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&systemConnected)systemTick()
  })

  return {admin(on:boolean){for(const b of adminButtons)b.hidden=!on},
    set onMute(fn:(name:string)=>void){onMute=fn},muted,lines,append,finish,clearLine,system,allows:(name:string)=>!silent&&!muted.has(name),get writing(){return !form.hidden},
    // Model reviews retract one delivery, while owner actions match text or a whole sender.
    erase(items:{name:string,text:string}[],names:string[]=[],reportId?:string){
      const gone=(el:Element)=>{
        const d=(el as HTMLElement).dataset
        return !!d.sender&&(reportId&&reportId===d.reportId||names.includes(d.sender)||items.some(i=>i.name===d.sender&&i.text===d.text))
      }
      for(const item of [...log.children,...feed.children])if(gone(item))item.remove()
      for(const [name,text] of lines)if(reportId&&lineIds.get(name)===reportId||names.includes(name)||items.some(i=>i.name===name&&i.text===text))clearLine(name)
    },
    resetHistory(){
      log.replaceChildren()
      feed.replaceChildren()
      muted.clear()
      restores.replaceChildren()
      systemRestore=true
    },
    status(view:Hud,onlineNow=false){
      log.hidden=!onlineNow||silent
      available=onlineNow
      online=onlineNow
      const status=panel.querySelector<HTMLElement>('#cityStatus')!
      chatToggle.setAttribute('aria-label',tr('Чат і гравці · ')+view.status)
      status.dataset.tone=view.tone
      status.querySelector('b')!.textContent=view.status
      status.querySelector('small')!.textContent=view.name
      status.title=view.name?tr('Ви: ')+view.name:''
      // The number alone while there is company, otherwise the reason there is none.
      barRoom.querySelector('b')!.textContent=onlineNow?String(ui.roomSize||1):ui.touch?'':view.status
      barRoom.dataset.tone=view.tone
      barRoom.title=view.status
      barRoom.setAttribute('aria-label',view.status)
      barChat.hidden=!onlineNow
      barRoom.hidden=ui.touch&&!onlineNow
      dock.hidden=!online
      button('connection').textContent=view.action
      button('connection').title=view.action===tr('У соло')?tr('Вийти зі спільного міста й грати самому'):
        view.action===tr('Вийти')?tr('Завершити гру з другом'):tr('Приєднатися до спільного міста')
      button('speak').hidden=button('silence').hidden=!onlineNow
      if(!onlineNow){
        close(false)
        room().hidden=true
        feed.replaceChildren()
        if(pending)finish(tr('Доставку не підтверджено'),true)
        for(const name of lines.keys())clearLine(name)
      }
    }}
}

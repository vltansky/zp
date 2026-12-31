import {tr} from './i18n.ts'
import type {Controls} from './control.ts'
import {markAdmin,type Hud} from './cityHud.ts'
import {telemetry} from './telemetry.ts'

export function cityChat(ui:Controls,send:(text:string,retry:boolean)=>void,toggle:()=>void,report:(name:string)=>boolean=()=>false){
  const panel=document.createElement('section')
  panel.id='cityChat'
  panel.innerHTML=`
    <div class="cityBar">
    <button id="chatToggle" class="touch" aria-label="${tr('Чат і гравці')}" aria-expanded="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 4v-4a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2Z M8 9h8 M8 13h5"/></svg></button>
    <span id="cityStatus" role="status"><i></i><b></b><small id="cityName"></small></span>
    <button id="speak">${tr('Чат')} <kbd>T</kbd></button><button id="silence" aria-label="${tr('Сховати чат')}">${tr('Сховати')}</button>
    <button id="connection"></button></div>
    <div id="cityLog" role="log"></div>
    <form hidden><input id="message" aria-label="${tr('Усім')}" placeholder="${tr('Усім')}" autocomplete="off" dir="auto">
    <button>${tr('Надіслати')}</button><button type="button" id="cancelChat">Esc</button></form>
    <output></output>`
  document.getElementById('ui')!.append(panel)
  const form=panel.querySelector('form')!,input=panel.querySelector('input')!,notice=panel.querySelector('output')!
  const button=(id:string)=>panel.querySelector<HTMLButtonElement>('#'+id)!
  const log=panel.querySelector<HTMLElement>('#cityLog')!
  const muted=new Set<string>(),lines=new Map<string,string>(),expires=new Map<string,number>()
  let pending=false,uncertain=false,available=false,silent=false,relock=false
  function clearLine(name:string){
    clearTimeout(expires.get(name))
    expires.delete(name)
    lines.delete(name)
  }
  // A late confirmation can clear only the original draft, never a subsequent edit.
  input.oninput=()=>{uncertain=false;notice.value=''}
  function close(discard=true){
    if(form.hidden)return
    form.hidden=true
    panel.classList.remove('writing')
    if(discard){uncertain=false;input.value='';notice.value=''}
    input.blur()
    if(relock&&document.hasFocus())document.getElementById('game')?.requestPointerLock?.()?.catch(()=>{})
    relock=false
  }
  function open(){
    if(ui.paused||document.querySelector('dialog[open],#loading'))return
    document.body.classList.remove('clean')
    if(!available){ui.toast(tr('Чат недоступний'));return}
    if(pending){ui.toast(tr('Очікуємо підтвердження'));return}
    if(silent)button('silence').click()
    ui.release()
    relock=!!document.pointerLockElement
    if(relock)document.exitPointerLock()
    chatToggle.setAttribute('aria-expanded','true')
    panel.classList.add('writing')
    form.hidden=false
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
  telemetry?.expose(button('speak'),'chat')
  chatToggle.onclick=()=>{
    const expanded=chatToggle.getAttribute('aria-expanded')!=='true'
    chatToggle.setAttribute('aria-expanded',String(expanded))
    if(!expanded)close(false)
  }
  button('connection').onclick=toggle
  button('speak').onclick=open
  button('cancelChat').onclick=()=>close()
  button('silence').onclick=()=>{
    silent=!silent
    close(false)
    log.hidden=silent
    button('silence').textContent=silent?tr('Показати'):tr('Сховати')
    for(const key of lines.keys())clearLine(key)
  }
  form.onsubmit=e=>{
    e.preventDefault()
    if(form.hidden||pending)return
    const text=input.value.trim()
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
  // Capture precedes the game's global shortcuts, including Escape and map jumps.
  window.addEventListener('keydown',e=>{
    if(form.hidden){
      if(e.code!=='KeyT'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||ui.paused||e.isComposing||
        (e.target as HTMLElement)?.matches?.('input,textarea,select,[contenteditable]'))return
      e.stopImmediatePropagation()
      e.preventDefault()
      open()
    }else{
      e.stopImmediatePropagation()
      if(e.isComposing)return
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
  function append(name:string,text:string,self:boolean,label=name,reportable=false,admin=false){
    if(silent||muted.has(name))return
    const row=document.createElement('div'),sender=document.createElement('button')
    row.dataset.sender=name
    sender.textContent=label
    markAdmin(sender,admin)
    sender.disabled=self
    sender.title=self?tr('Ви'):tr('Вимкнути повідомлення')
    const mute=(note:string)=>{
      muted.add(name)
      clearLine(name)
      for(const item of log.querySelectorAll('div'))if(item.dataset.sender===name)item.remove()
      ui.toast(label+note)
    }
    sender.onclick=()=>mute(tr(' · повідомлення вимкнено'))
    const message=document.createElement('bdi')
    message.textContent=text
    row.append(sender,' ',message)
    if(reportable&&!self){
      const flag=document.createElement('button')
      flag.className='report'
      flag.textContent='⚑'
      flag.title=tr('Поскаржитися')
      flag.setAttribute('aria-label',tr('Поскаржитися'))
      flag.onclick=()=>{
        if(report(name))mute(tr(' · скаргу надіслано, повідомлення вимкнено'))
        else ui.toast(tr('Немає зв’язку'))
      }
      row.append(' ',flag)
    }
    log.append(row)
    if(log.childElementCount>40)log.firstChild!.remove()
    log.scrollTop=log.scrollHeight
    setTimeout(()=>row.classList.add('old'),12000)
    clearLine(name)
    lines.set(name,text)
    expires.set(name,window.setTimeout(()=>clearLine(name),5000))
  }
  return {lines,append,finish,clearLine,allows:(name:string)=>!silent&&!muted.has(name),get writing(){return !form.hidden},
    resetHistory(){
      log.replaceChildren()
      muted.clear()
    },
    status(view:Hud,online=false){
      log.hidden=!online||silent
      available=online
      const status=panel.querySelector<HTMLElement>('#cityStatus')!
      chatToggle.setAttribute('aria-label',tr('Чат і гравці · ')+view.status)
      status.dataset.tone=view.tone
      status.querySelector('b')!.textContent=view.status
      status.querySelector('small')!.textContent=view.name
      status.title=view.name?tr('Ви: ')+view.name:''
      button('connection').textContent=view.action
      button('connection').title=view.action===tr('У соло')?tr('Вийти зі спільного міста й грати самому'):
        view.action===tr('Вийти')?tr('Завершити гру з другом'):tr('Приєднатися до спільного міста')
      button('speak').hidden=button('silence').hidden=!online
      if(!online){
        close(false)
        if(pending)finish(tr('Доставку не підтверджено'),true)
        for(const name of lines.keys())clearLine(name)
      }
    }}
}

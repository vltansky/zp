// The sheet that hands a player's wish to ChatGPT. A small line after every sent note opens it.
import {chatLink,guideUrl,promptFor,sendingCode,type Task} from './aiAssistants.ts'
import {placeLine} from './changeRequests.ts'
import type {Controls} from './control.ts'
import {icon} from './controlIcons.ts'
import {placeName,tr} from './i18n.ts'
import {receiptOf,rememberChange} from './myChanges.ts'
import {telemetry} from './telemetry.ts'

// Long enough to read and reach for while driving.
const offerMs=10000

export function aiContribute(ui:Controls){
  const dlg=document.createElement('dialog')
  dlg.id='aiSheet'
  dlg.setAttribute('aria-labelledby','aiTitle')
  const away='target="_blank" rel="noopener"'
  dlg.innerHTML=`<header><div><h2 id="aiTitle">${tr('Зробіть це з ChatGPT')}</h2><p class="lead">${tr('Знати код не треба: ChatGPT сам змінить гру за вашим описом.')}</p></div>
    <button type="button" class="close" aria-label="${tr('Закрити')}">${icon('close')}</button></header>
    <div class="aiNote"><blockquote></blockquote><small></small></div>
    <ol><li>${tr('Відкрийте ChatGPT у режимі Work. Текст для нього вже готовий.')}</li>
    <li>${tr('Надішліть його й відповідайте на запитання.')}</li>
    <li>${tr('Ми перевіримо зміну, додамо її в гру й назвемо ваш нікнейм у «Що нового».')}</li></ol>
    <p class="aiWork"><b>${tr('Потрібен режим Work. На телефоні й у браузері він є лише в платних планах, від Plus. У застосунку ChatGPT для комп’ютера він є в усіх планах.')}</b> ${tr('Немає Work? Нічого робити не треба: ваш запит ми вже маємо.')}</p>
    <a class="aiGo" ${away}>${tr('Відкрити ChatGPT')}</a>
    <button type="button" class="aiCopy">${tr('Скопіювати текст')}</button>
    <output role="status"></output>
    <details><summary>${tr('Що побачить ChatGPT?')}</summary><textarea readonly rows="9" aria-label="${tr('Текст для ChatGPT')}"></textarea></details>
    <p class="aiNeeds">${tr('Обліковий запис GitHub не потрібен: ChatGPT надішле зміну сам.')} ${tr('Надішле, щойно вона готова, а виправити можна й потім. Зміну, хід роботи й незавершений код бачать усі на GitHub.')} <a href="${guideUrl}" ${away}>${tr('Докладніше')}</a></p>`
  document.getElementById('ui')!.append(dlg)
  const $=<E extends HTMLElement>(q:string)=>dlg.querySelector<E>(q)!
  const preview=$<HTMLTextAreaElement>('textarea'),notice=$('output'),go=$<HTMLAnchorElement>('.aiGo')
  const details=$<HTMLDetailsElement>('details'),copyButton=$<HTMLButtonElement>('.aiCopy')
  const server=new URLSearchParams(location.search).get('changes')??undefined
  let task:Task={},code:string|undefined,attempt=0
  const say=(message:string,error=false)=>{notice.textContent=message;notice.className=error?'error':''}
  // From here on the change may be sent, so the game remembers it to tell the player when it is accepted.
  async function remember(){
    const {text='',place}=task,at=Date.now()
    rememberChange({r:await receiptOf(code!),t:text.replace(/\s+/g,' ').trim(),at,...(place&&{p:[Math.round(place.x),Math.round(place.z)]})})
  }
  async function copy(done:string){
    void remember().catch(()=>{})
    try{
      await navigator.clipboard.writeText(promptFor(task,code!))
      say(done)
    }catch{
      details.open=true
      preview.focus();preview.select()
      say(tr('Не вдалося скопіювати. Текст виділено: скопіюйте його вручну.'),true)
    }
  }
  // ChatGPT may drop the text, for example while signing in, so the click copies it too.
  go.onclick=e=>{
    if(!code){e.preventDefault();if(!go.hasAttribute('aria-busy'))void prepare();return}
    telemetry?.used('ai','chatgpt')
    void copy(tr('Якщо в ChatGPT порожньо, вставте текст: ми його скопіювали.'))
  }
  copyButton.onclick=()=>{
    telemetry?.used('ai','copy')
    void copy(tr('Скопійовано. Вставте текст у ChatGPT.'))
  }
  // The change is sent with a code, so there is nothing to open until the code is here.
  async function prepare(){
    const mine=++attempt
    code=undefined
    say('')
    copyButton.hidden=details.hidden=true
    go.removeAttribute('href');go.setAttribute('role','button');go.tabIndex=0
    go.setAttribute('aria-busy','true')
    go.textContent=tr('Готуємо текст…')
    const got=await sendingCode(task,server)
    if(mine!==attempt)return
    go.removeAttribute('aria-busy')
    if(!got){
      telemetry?.used('ai','nocode')
      go.textContent=tr('Спробувати ще раз')
      say(tr('Зараз не вдається прийняти зміну. Спробуйте пізніше.'),true)
      return
    }
    code=got
    preview.value=promptFor(task,code)
    go.href=chatLink(task,code);go.removeAttribute('role')
    go.textContent=tr('Відкрити ChatGPT')
    copyButton.hidden=details.hidden=false
  }
  const close=()=>{if(dlg.open)dlg.close()}
  dlg.onclose=()=>{ui.paused=!!document.querySelector('dialog[open]');ui.last=0}
  dlg.onclick=e=>{if(e.target===dlg)close()}
  $('.close').onclick=close
  // The game listens on window; typing and Escape here belong to the sheet.
  dlg.onkeydown=e=>{
    e.stopPropagation()
    // Without an address the link is a button, and a button answers to the keyboard.
    if(e.target===go&&!go.href&&(e.key==='Enter'||e.key===' ')){e.preventDefault();go.click()}
    if(e.key==='Escape'){e.preventDefault();close()}
  }
  function open(next:Task){
    if(dlg.open)return
    task=next
    $('blockquote').textContent=task.text??''
    $('.aiNote small').textContent=task.place?placeName(placeLine(task.place)):''
    $('.aiNote').hidden=!task.text
    say('')
    details.open=false
    ui.release()
    if(document.pointerLockElement)document.exitPointerLock()
    ui.paused=true
    telemetry?.used('ai','note')
    dlg.showModal()
    void prepare()
    dlg.scrollTop=0
    go.focus({preventScroll:true})
  }
  // The line thanks for the note and leaves by itself: the game goes on behind it. On a computer the mouse turns
  // the view, so a key opens it too.
  const offer=document.createElement('div')
  offer.id='aiOffer';offer.hidden=true
  offer.setAttribute('role','status')
  offer.innerHTML=`<span></span><button type="button">${tr('Зробити самому з ChatGPT')}<kbd>L</kbd></button>`
  document.getElementById('ui')!.append(offer)
  let offered:Task|undefined,timer=0
  const withdraw=()=>{clearTimeout(timer);offer.hidden=true;offered=undefined}
  const take=()=>{const next=offered;withdraw();if(next)open(next)}
  offer.querySelector('button')!.onclick=take
  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyL'||!offered||e.repeat||e.ctrlKey||e.metaKey||e.altKey||ui.paused||document.querySelector('dialog[open]')||
      e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable]'))return
    // L also folds a wing mirror; while the line shows, it means the line.
    e.preventDefault();e.stopImmediatePropagation();take()
  },true)
  return (thanks:string,next:Task)=>{
    withdraw()
    offered=next
    telemetry?.used('ai','offer')
    offer.querySelector('span')!.textContent=thanks
    offer.hidden=false
    timer=window.setTimeout(withdraw,offerMs)
  }
}

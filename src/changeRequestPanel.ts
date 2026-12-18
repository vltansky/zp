import type {Controls} from './control.ts'
import {revision} from './cityWire.ts'
import {appendDictation,type Audio,compose,flush,loadDraft,maxText,mergeMethod,payload,placeLine,requestKey,requestsDestination,saveDraft,sinkFor,spot,submit,
  type InputMethod,type Spot} from './changeRequests.ts'
import {dictation,recognitionCtor,type VoiceLang} from './voiceInput.ts'
import {clock,dataUrl,kilobytes,maxAudioSec,recorderEnv,sharedMicConflict,voiceRecorder} from './voiceRecorder.ts'

// Tab, the menu or settings open a form for what is missing on the map.
export function changeRequestPanel(ui:Controls,models:string[]){
  let store:Storage|undefined
  try{store=localStorage}catch{/* Private mode: the form still sends, nothing persists. */}
  const sink=sinkFor(requestsDestination(new URL(location.href),document.querySelector<HTMLMetaElement>('meta[name="zp-requests"]')?.content??''))
  const dlg=document.createElement('dialog')
  dlg.id='changeRequest'
  dlg.setAttribute('aria-labelledby','changeTitle')
  dlg.innerHTML=`<form method="dialog"><header><div><h2 id="changeTitle">Запросити зміни</h2><p>Чого не вистачає на карті?</p></div>
    <button type="button" class="close" aria-label="Закрити (Esc)"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
    <p class="spot" title="Місце додається автоматично"></p>
    <div class="field"><textarea rows="5" maxlength="${maxText}" dir="auto" aria-label="Опис змін"
      placeholder="Напиши або надиктуй, чого тут не вистачає чи що поправити..."></textarea><p class="interim" aria-live="polite"></p></div>
    <div class="voice"><button type="button" class="mic" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><span>Диктувати</span></button>
    <button type="button" class="lang" title="Мова диктування"></button><span class="count"></span></div>
    <div class="voice"><button type="button" class="rec" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/></svg><span>Записати голос</span></button>
    <span class="timer" aria-live="off"></span></div>
    <div class="clip" hidden><audio controls preload="metadata"></audio><div class="voice"><span class="clipInfo"></span>
    <button type="button" class="again">Перезаписати</button><button type="button" class="drop">Видалити</button></div></div>
    <output role="status"></output>
    <div class="row"><small><kbd>Ctrl</kbd>+<kbd>Enter</kbd> Надіслати <kbd>Esc</kbd> Закрити</small><button type="button" class="retry" hidden>Повторити</button><button type="submit" class="send">Надіслати</button></div></form>`
  document.getElementById('ui')!.append(dlg)
  const $=<E extends HTMLElement>(q:string)=>dlg.querySelector<E>(q)!
  const text=$<HTMLTextAreaElement>('textarea'),interim=$('.interim'),notice=$('output'),count=$('.count')
  const rec=$<HTMLButtonElement>('.rec'),timer=$('.timer'),clipBox=$('.clip'),player=$<HTMLAudioElement>('.clip audio'),clipInfo=$('.clipInfo')
  const mic=$<HTMLButtonElement>('.mic'),langButton=$<HTMLButtonElement>('.lang'),send=$<HTMLButtonElement>('.send'),retry=$<HTMLButtonElement>('.retry')
  const draft=loadDraft(store)
  let method:InputMethod|undefined=draft.method,here:Spot|undefined,busy=false,wasPaused=false,relock=false
  text.value=draft.text
  let lang:VoiceLang='uk-UA'
  try{if(store?.getItem('zp-voice-lang')==='ru-RU')lang='ru-RU'}catch{/* Default to Ukrainian. */}
  const say=(message:string,kind='')=>{notice.textContent=message;notice.className=kind}
  const keep=()=>saveDraft(store,{text:text.value,method})
  const counter=()=>{count.textContent=[...text.value].length+' / '+maxText}
  const voice=dictation(recognitionCtor(window),{
    interim(t){interim.textContent=t},
    final(t){
      text.value=[...appendDictation(text.value,t)].slice(0,maxText).join('')
      method=mergeMethod(method,'voice');keep();counter()
    },
    state(on){
      mic.classList.toggle('recording',on);mic.setAttribute('aria-pressed',String(on))
      mic.querySelector('span')!.textContent=on?'Зупинити':'Диктувати'
      if(on)say('Говоріть… Текст з’явиться в полі')
      else if(notice.className===''&&notice.textContent?.startsWith('Говоріть'))say('')
    },
    error(message){say(message,'error')}
  },lang)
  const showLang=()=>{langButton.textContent=voice.lang==='uk-UA'?'UK':'RU';langButton.setAttribute('aria-label','Мова диктування: '+(voice.lang==='uk-UA'?'українська':'російська'))}
  showLang()
  if(!voice.supported){mic.disabled=true;mic.title='Диктування недоступне в цьому браузері';langButton.hidden=true}
  const exclusive=sharedMicConflict(navigator.userAgent)
  const recorder=voiceRecorder(recorderEnv(window),{
    state(state){
      const on=state==='recording'||state==='starting'
      rec.classList.toggle('recording',on);rec.setAttribute('aria-pressed',String(on))
      rec.querySelector('span')!.textContent=on?'Зупинити запис':recorder?.clip?'Записати знову':'Записати голос'
      if(!on)timer.textContent=''
      if(state==='recording')say(exclusive?'Йде запис. Диктування вимкнено, поки пишеться голос':'Йде запис голосу…')
      else if(notice.className===''&&notice.textContent?.startsWith('Йде запис'))say('')
      showClip()
    },
    tick(sec){timer.textContent=clock(sec)+' / '+clock(maxAudioSec)},
    error(message){say(message,'error')}
  })
  function showClip(){
    const clip=recorder?.clip
    clipBox.hidden=!clip
    if(!clip){player.removeAttribute('src');player.load?.();return}
    const url=recorder.preview()
    if(url&&player.getAttribute('src')!==url)player.src=url
    clipInfo.textContent='Голосове '+clock(clip.durationSec)+' · '+kilobytes(clip.sizeBytes)
  }
  function hideClip(){
    player.pause?.();player.removeAttribute('src');player.load?.()
    recorder.unpreview()
  }
  if(!recorder.supported){rec.disabled=true;rec.title='Запис голосу недоступний у цьому браузері'}
  rec.onclick=()=>{
    // Safari and iOS cannot feed one microphone to dictation and the recorder at once.
    if(exclusive&&recorder.state!=='recording')voice.cancel()
    if(recorder.clip&&recorder.state==='ready')hideClip()
    void recorder.toggle()
  }
  $('.drop').onclick=()=>{hideClip();recorder.discard();showClip();rec.focus()}
  $('.again').onclick=()=>{hideClip();recorder.discard();if(exclusive)voice.cancel();void recorder.start()}
  mic.onclick=()=>{
    if(exclusive&&(recorder.state==='recording'||recorder.state==='starting')){say('Спершу зупиніть запис голосу, потім диктуйте','error');return}
    voice.toggle()
  }
  langButton.onclick=()=>{
    voice.setLang(voice.lang==='uk-UA'?'ru-RU':'uk-UA');showLang()
    try{store?.setItem('zp-voice-lang',voice.lang)}catch{/* Remembered for this page only. */}
  }
  text.oninput=()=>{method=mergeMethod(method,'text');keep();counter()}
  function place(){
    const p=ui.player,street=p.world.street(p.x,p.z,true,true).edge?.r.name
    const hud=document.getElementById('name')?.textContent??''
    return spot(p,models[p.model],street,hud==='Запоріжжя'?undefined:hud)
  }
  function open(){
    if(dlg.open||document.getElementById('loading'))return
    // Capture where the player stands now, not where the car rolls to.
    here=place()
    $('.spot').textContent=placeLine(here)
    ui.release()
    relock=!!document.pointerLockElement
    if(relock)document.exitPointerLock()
    wasPaused=ui.paused;ui.paused=true
    document.body.classList.remove('clean')
    if(!busy){say(sink?'':'Надсилання вимкнено: запит збережеться на цьому пристрої');retry.hidden=true}
    counter()
    showClip()
    dlg.showModal()
    text.focus()
    text.setSelectionRange(text.value.length,text.value.length)
    void deliver()
  }
  function close(){
    if(!dlg.open)return
    voice.cancel()
    interim.textContent=''
    keep()
    // The microphone and the preview URL are freed; a finished clip waits in memory for the next open.
    void recorder.close().then(hideClip)
    dlg.close()
    // A field left focused in the closed form would swallow the game's keys.
    if(dlg.contains(document.activeElement))(document.activeElement as HTMLElement).blur()
    // Resume at once: the next key after Escape already drives.
    ui.paused=wasPaused||!!document.querySelector('dialog[open]');ui.last=0
    if(relock&&!ui.paused&&document.hasFocus())document.getElementById('game')?.requestPointerLock?.()?.catch(()=>ui.toast('Огляд мишею обмежено вікном'))
    relock=false
  }
  dlg.oncancel=e=>{e.preventDefault();close()}
  dlg.onclick=e=>{if(e.target===dlg)close()}
  $('.close').onclick=close
  let flushing:Promise<void>|undefined
  // One pass at a time so a queued request is never sent twice.
  function deliver(){
    return flushing??=flush(sink,store,fetch.bind(window)).then(sent=>{
      if(sent)ui.toast('Надіслано збережених запитів: '+sent)
    }).finally(()=>{flushing=undefined})
  }
  async function go(){
    if(busy)return
    // Whatever is still being recognized belongs to this request.
    if(interim.textContent){text.value=appendDictation(text.value,interim.textContent);method=mergeMethod(method,'voice')}
    voice.cancel()
    busy=true
    // A running recording ends here and goes with this request.
    const clip=await recorder.stop()
    const ready=compose(text.value,method,!!clip)
    if('error' in ready){busy=false;say(ready.error,'error');text.focus();return}
    here??=place()
    send.disabled=true;retry.hidden=true;dlg.classList.add('busy');say('Надсилання…')
    keep()
    let audio:Audio|undefined
    if(clip)audio={dataUrl:await dataUrl(clip.blob,clip.mime),mime:clip.mime,durationSec:clip.durationSec,sizeBytes:clip.sizeBytes}
    const result=await submit(sink,payload(ready.text,ready.method,here,voice.lang,{userAgent:navigator.userAgent,clientVersion:revision,audio}),store,fetch.bind(window))
    busy=false;send.disabled=false;dlg.classList.remove('busy')
    if(result.state==='failed'){say(result.message,'error');retry.hidden=false;return}
    text.value='';method=undefined;keep();counter()
    hideClip();recorder.discard();showClip()
    say(result.state==='sent'?'Збережено! Дякуємо':'Збережено на цьому пристрої. Надішлемо, коли сервер буде доступний','done')
    setTimeout(()=>{if(dlg.open&&notice.className==='done'&&!text.value&&!recorder.clip)close()},1800)
  }
  dlg.querySelector('form')!.onsubmit=e=>{e.preventDefault();void go()}
  retry.onclick=()=>void go()
  // Capture precedes the game's shortcuts, the chat and the menus.
  window.addEventListener('keydown',e=>{
    const action=requestKey(e,{open:dlg.open,chooser:!document.getElementById('chooser')?.hidden,loading:!!document.getElementById('loading'),
      paused:ui.paused,photo:ui.photo.active,otherDialog:!!document.querySelector('dialog[open]')})
    if(action==='pass')return
    e.stopImmediatePropagation()
    if(action==='swallow')return
    e.preventDefault()
    if(action==='open')open()
    else if(action==='close')close()
    else void go()
  },true)
  for(const id of ['cityRequest','requestBtn']){
    const b=document.getElementById(id)
    if(b)b.onclick=open
  }
  void deliver()
}

import type {Controls} from './control.ts'
import {revision} from './cityWire.ts'
import {appendDictation,attachShot,type Audio,flush,loadDraft,maxText,mergeMethod,payload,placeLine,requestKey,requestsDestination,saveDraft,sinkFor,spot,submit,
  type InputMethod,type Spot} from './changeRequests.ts'
import {dictation,recognitionCtor,type VoiceLang} from './voiceInput.ts'
import {requestFlow} from './requestFlow.ts'
import {fitShot,grabFrame,shotEncoder,shotQuality,type Shot,type Surface} from './screenshot.ts'
import {clock,dataUrl,kilobytes,maxAudioSec,recorderEnv,type RecState,sharedMicConflict,voiceRecorder} from './voiceRecorder.ts'

// I, the HUD chip, the menu, settings or R3 open a voice-first form for what is missing on the map: it records at once, Enter sends.
// `frame` draws the scene once and returns the WebGL canvas, so the request carries a picture of the view.
export function changeRequestPanel(ui:Controls,models:string[],frame?:()=>HTMLCanvasElement){
  let store:Storage|undefined
  try{store=localStorage}catch{/* Private mode: the form still sends, nothing persists. */}
  const sink=sinkFor(requestsDestination(new URL(location.href),document.querySelector<HTMLMetaElement>('meta[name="zp-requests"]')?.content??''))
  const dlg=document.createElement('dialog')
  dlg.id='changeRequest'
  dlg.setAttribute('aria-labelledby','changeTitle')
  dlg.setAttribute('aria-describedby','changeAbout')
  // The copy describes what the code below really does: the recording starts on open, place and picture ride along, the outbox waits for a connection.
  dlg.innerHTML=`<form method="dialog"><header><div><h2 id="changeTitle">Запросити зміни</h2>
    <p class="lead">Ми разом із гравцями відтворюємо Запоріжжя 2015–2016 років. Кожен запит робить місто повнішим і точнішим.</p></div>
    <button type="button" class="close" aria-label="Скасувати (Esc)"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
    <div class="about" id="changeAbout"><p class="ask"><b>Чого бракує, що не так чи зламалося?</b> Будинки, двори, вивіски, магазини, пам’ятки, дрібниці на вулицях, баги.
    Розкажіть усе, що пам’ятаєте: що саме, де, як виглядало. Ми переглядаємо кожен запит і згодом додаємо деталі в місто.</p>
    <ul class="how"><li>Голос записується одразу після відкриття, до хвилини. Можна й написати текст.</li>
    <li>Самі додаються місце (вулиця, координати), напрямок погляду, пішки чи авто, знімок кадру (коли вдається), версія гри й дані браузера.</li>
    <li>Запит із записом, знімком і місцем публікуємо відкрито на GitHub, без вашого імені та даних браузера.</li>
    <li>Немає зв’язку? Запит збережеться на пристрої й надішлеться, коли ви знову відкриєте гру або цю форму.</li></ul></div>
    <div class="where"><img class="shot" alt="Знімок кадру додано" title="Знімок кадру додається автоматично" hidden><p class="spot" title="Місце додається автоматично"></p></div>
    <div class="take" tabindex="-1" data-state="idle"><span class="dot" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span>
    <div><b class="status" aria-live="polite"></b><span class="timer" aria-live="off"></span></div>
    <button type="button" class="rec"><span></span></button></div>
    <div class="clip" hidden><audio controls preload="metadata"></audio><div class="voice"><span class="clipInfo"></span>
    <button type="button" class="again">Перезаписати</button><button type="button" class="drop">Видалити</button></div></div>
    <output role="status"></output>
    <button type="button" class="manual" aria-expanded="false" aria-controls="changeText">Написати текст вручну</button>
    <div class="field" id="changeText" hidden><textarea rows="4" maxlength="${maxText}" dir="auto" aria-label="Опис змін (необов’язково)"
      placeholder="Необов’язково: що додати чи поправити. Shift+Enter — новий рядок"></textarea><p class="interim" aria-live="polite"></p>
    <div class="voice"><button type="button" class="mic" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><span>Диктувати</span></button>
    <button type="button" class="lang" title="Мова диктування"></button><span class="count"></span></div></div>
    <div class="row"><small><kbd>Enter</kbd>/<kbd>A</kbd> надіслати · <kbd>Esc</kbd>/<kbd>B</kbd> скасувати</small><button type="button" class="retry" hidden>Повторити</button><button type="submit" class="send">Надіслати ↵</button></div></form>`
  document.getElementById('ui')!.append(dlg)
  const $=<E extends HTMLElement>(q:string)=>dlg.querySelector<E>(q)!
  const text=$<HTMLTextAreaElement>('textarea'),interim=$('.interim'),notice=$('output'),count=$('.count'),field=$('.field'),manual=$<HTMLButtonElement>('.manual')
  const take=$('.take'),status=$('.status'),rec=$<HTMLButtonElement>('.rec'),timer=$('.timer'),clipBox=$('.clip'),player=$<HTMLAudioElement>('.clip audio'),clipInfo=$('.clipInfo')
  const mic=$<HTMLButtonElement>('.mic'),langButton=$<HTMLButtonElement>('.lang'),send=$<HTMLButtonElement>('.send'),retry=$<HTMLButtonElement>('.retry')
  const thumb=$<HTMLImageElement>('.shot'),surface=document.createElement('canvas')
  const scratch=()=>document.createElement('canvas') as Surface
  let encode:ReturnType<typeof shotEncoder>|undefined
  const draft=loadDraft(store)
  let method:InputMethod|undefined=draft.method,here:Spot|undefined,wasPaused=false,relock=false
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
  const labels:Record<RecState,[string,string]>={starting:['Вмикаємо мікрофон…','Скасувати'],recording:['Слухаю. Говоріть','Зупинити'],
    ready:['Запис готовий',''],idle:['Голос не записується','Записати голос']}
  const recorder=voiceRecorder(recorderEnv(window),{
    state:paint,
    tick(sec){timer.textContent=clock(sec)+' / '+clock(maxAudioSec)},
    error(message){flow.error(message)}
  })
  function paint(state:RecState){
    take.dataset.state=state
    status.textContent=labels[state][0]
    rec.querySelector('span')!.textContent=labels[state][1]
    rec.hidden=state==='ready'
    if(state!=='recording')timer.textContent=''
    if(state==='recording'&&exclusive&&!field.hidden)say('Диктування вимкнено, поки пишеться голос')
    showClip()
  }
  paint(recorder.state)
  if(!recorder.supported){rec.disabled=true;status.textContent='Запис голосу недоступний'}
  function showClip(){
    const clip=recorder.clip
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
  function unfold(focus=true){
    field.hidden=false;manual.setAttribute('aria-expanded','true')
    if(!focus)return
    text.focus()
    text.setSelectionRange(text.value.length,text.value.length)
  }
  const flow=requestFlow(recorder,async request=>{
    here??=place()
    keep()
    const clip=request.clip
    let audio:Audio|undefined
    if(clip)audio={dataUrl:await dataUrl(clip.blob,clip.mime),mime:clip.mime,durationSec:clip.durationSec,sizeBytes:clip.sizeBytes}
    const body=payload(request.text,request.method,here,voice.lang,{userAgent:navigator.userAgent,clientVersion:revision,audio})
    // The picture shrinks to the room the voice note and the text leave.
    const shot=encode
    return submit(sink,shot?attachShot(body,room=>fitShot(shot,room)):body,store,fetch.bind(window))
  },{
    text:()=>text.value,
    method:()=>method,
    manual:unfold,
    say,
    busy(on){send.disabled=on;dlg.classList.toggle('busy',on);if(on)retry.hidden=true},
    failed(message){say(message,'error');retry.hidden=false},
    sent(result){
      text.value='';method=undefined;keep();counter()
      close()
      ui.toast(result.state==='sent'?'Запит надіслано. Дякуємо!':'Запит збережено на пристрої. Надішлемо, коли буде зв’язок')
    }
  })
  // Safari and iOS cannot feed one microphone to dictation and the recorder at once.
  const record=()=>{if(exclusive)voice.cancel();hideClip();say('');void recorder.start()}
  rec.onclick=()=>{if(recorder.state==='idle')record();else void recorder.stop()}
  $('.drop').onclick=()=>{hideClip();recorder.discard();showClip();rec.focus()}
  $('.again').onclick=()=>{recorder.discard();record()}
  manual.onclick=()=>{
    if(field.hidden){unfold();return}
    field.hidden=true;manual.setAttribute('aria-expanded','false');take.focus()
  }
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
  // The scene is drawn and copied before the panel opens, so the picture shows the view and not the form.
  function snap(){
    forget()
    if(!frame||!grabFrame(frame,surface as Surface))return
    encode=shotEncoder(surface as Surface,scratch)
    // JPEG encoding waits until the panel is on screen.
    setTimeout(()=>{
      const shot:Shot|undefined=encode?.(1,shotQuality)
      if(!shot||!dlg.open)return
      thumb.src=shot.dataUrl;thumb.hidden=false
    })
  }
  function forget(){encode=undefined;thumb.hidden=true;thumb.removeAttribute('src')}
  function open(){
    if(dlg.open||document.getElementById('loading'))return
    snap()
    // Capture where the player stands now, not where the car rolls to.
    here=place()
    $('.spot').textContent=placeLine(here)
    ui.release()
    relock=!!document.pointerLockElement
    if(relock)document.exitPointerLock()
    wasPaused=ui.paused;ui.paused=true
    document.body.classList.remove('clean')
    say(sink?'':'Надсилання вимкнено: запит збережеться на цьому пристрої');retry.hidden=true
    counter()
    showClip()
    field.hidden=!text.value;manual.setAttribute('aria-expanded',String(!field.hidden))
    dlg.showModal()
    take.focus()
    // Recording starts inside the I press or tap, so the permission prompt is tied to it.
    flow.open()
    void deliver()
  }
  function close(){
    // A request on its way finishes first.
    if(!dlg.open||flow.sending)return
    // Nothing is sent: the recording is dropped and the microphone freed; typed text stays as a draft.
    flow.cancel()
    voice.cancel()
    interim.textContent=''
    keep()
    hideClip()
    forget()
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
  function go(){
    if(flow.sending)return
    // Whatever is still being recognized belongs to this request.
    if(interim.textContent){text.value=appendDictation(text.value,interim.textContent);method=mergeMethod(method,'voice');interim.textContent=''}
    voice.cancel()
    return flow.submit()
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
  for(const id of ['cityRequest','requestBtn','requestHud']){
    const b=document.getElementById(id)
    if(b)b.onclick=open
  }
  void deliver()
}

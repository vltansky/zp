import {aiContribute} from './aiContribute.ts'
import {issueFromRequest} from './aiAssistants.ts'
import {carIndex,carNames} from './carChoice.ts'
import {placeName,tr} from './i18n.ts'
import {savedNick} from './playerProfile.ts'
import {withTerms} from './termsGate.ts'
import type {Controls} from './control.ts'
import {telemetry} from './telemetry.ts'
import {town,townName} from './towns.ts'
import {revision} from './cityWire.ts'
import {attachShot,type Audio,flush,loadDraft,maxText,mergeMethod,payload,placeLine,requestKey,requestsDestination,saveDraft,senderId,sinkFor,spot,submit,
  type InputMethod,type Spot} from './changeRequests.ts'
import {requestFlow} from './requestFlow.ts'
import {fitShot,grabFrame,pastedImages,readPhoto,withPhoto,shotEncoder,shotQuality,type Shot,type Surface} from './screenshot.ts'
import {clock,dataUrl,maxAudioSec,recorderEnv,type RecState,voiceRecorder} from './voiceRecorder.ts'

type Mode='voice'|'text'
const modeKey='zp-change-mode'
// The counter shows only near the limit, where it helps.
const countFrom=1600
// A recording this short when the player switches to text was the automatic start, not something said.
const strayAudioSec=2
// Shown while recording when the microphone delivers only silence; cleared once the voice is heard.
const quietNote=tr('Мікрофон не чує звуку. Перевірте, який мікрофон вибрано в браузері чи системі')
const mic='<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>'
const pen='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg>'
const redo='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.2-5.1L5 9M5 4v5h5"/></svg>'
const bin='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>'
const cross='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'

// I, the HUD chip, the menu, settings or R3 open the form for what is missing on the map.
// Two remembered modes: «Текст» (the default) opens the field, «Голос» records at once. Enter sends.
// `frame` draws the scene once and returns the WebGL canvas, so the request carries a picture of the view.
export function changeRequestPanel(ui:Controls,garage:string[],frame?:()=>HTMLCanvasElement){
  const models=carNames(garage)
  let store:Storage|undefined
  try{store=localStorage}catch{/* Private mode: the form still sends, nothing persists. */}
  const sink=sinkFor(requestsDestination(new URL(location.href),document.querySelector<HTMLMetaElement>('meta[name="zp-requests"]')?.content??''))
  const dlg=document.createElement('dialog')
  dlg.id='changeRequest'
  dlg.setAttribute('aria-labelledby','changeTitle')
  dlg.setAttribute('aria-describedby','changeAbout')
  // The copy describes what the code really does: sync.mjs publishes the voice note, text, picture and place as a GitHub issue
  // with the nickname if there is one and without the user agent; the outbox waits for a connection.
  // One box holds the words or the recording with what travels along; the button in its corner swaps the two ways.
  dlg.innerHTML=`<form method="dialog"><header><div><h2 id="changeTitle">${tr('Запросити зміни')}</h2><p class="lead">${tr('Чого бракує у Запоріжжі 2015–2016 років?')}</p></div>
    <kbd class="escKey">Esc</kbd><button type="button" class="close" aria-label="${tr('Скасувати (Esc)')}">${cross}</button></header>
    <div class="composer"><div class="voicePane" hidden><div class="take" tabindex="-1" data-state="idle"><button type="button" class="rec">${mic}<i aria-hidden="true"></i></button>
    <div><b class="status" aria-live="polite"></b><span class="hint">${tr('До хвилини. Що саме, де, як виглядало')}</span><span class="timer" aria-live="off"></span></div></div>
    <div class="clip" hidden><audio controls preload="metadata"></audio><button type="button" class="again" title="${tr('Перезаписати')}" aria-label="${tr('Перезаписати')}">${redo}</button><button type="button" class="drop" title="${tr('Видалити')}" aria-label="${tr('Видалити')}">${bin}</button></div></div>
    <div class="field" id="changeText"><textarea rows="4" maxlength="${maxText}" dir="auto" aria-label="${tr('Опис змін')}"
      placeholder="${tr('Будинок, вивіска, магазин, баг. Що саме, де, як виглядало')}"></textarea><span class="count" hidden></span></div>
    <div class="chips"><span class="chip shotChip" title="${tr('Кадр')}" hidden><img class="shot" alt="${tr('Кадр')}"><button type="button" class="x unshot" aria-label="${tr('Не додавати кадр')}">${cross}</button></span>
    <input type="file" accept="image/*" hidden>
    <button type="button" class="chip pickPhoto" title="${tr('Додати фото')} ${tr('або перетягніть чи вставте')}" aria-label="${tr('Додати фото')}">+ ${tr('Фото')}</button>
    <span class="chip photoChip" title="${tr('Фото')}" hidden><img alt="${tr('Фото')}"><button type="button" class="x unphoto" aria-label="${tr('Видалити фото')}">${cross}</button></span>
    <span class="chip clipChip" hidden>${mic}<span class="clipLen"></span><button type="button" class="x unclip" aria-label="${tr('Видалити голосове')}">${cross}</button></span>
    <button type="button" class="chip textChip" hidden></button>
    <div class="modes" role="group" aria-label="${tr('Спосіб запиту')}"><button type="button" data-mode="text" aria-pressed="true">${pen}${tr('Текст')}</button><button type="button" data-mode="voice" aria-pressed="false">${mic}${tr('Голос')}</button></div></div></div>
    <p class="public" id="changeAbout"><b>${tr('Запит буде публічним.')}</b> <span class="signed"></span></p>
    <details class="more"><summary><span class="spot" title="${tr('Місце додається автоматично')}"></span><span class="ask">${tr('Що ще додається?')}</span></summary><ul><li class="exact"></li><li>${tr('Напрямок погляду, пішки чи авто, версія гри.')}</li>
    <li>${tr('Дані браузера бачимо тільки ми, вони не публікуються.')}</li><li>${tr('Без зв’язку запит чекає на пристрої й надішлеться пізніше.')}</li></ul></details>
    <output role="status"></output>
    <div class="row"><button type="submit" class="send"><span></span><kbd></kbd></button></div></form>`
  document.getElementById('ui')!.append(dlg)
  const $=<E extends HTMLElement>(q:string)=>dlg.querySelector<E>(q)!
  const text=$<HTMLTextAreaElement>('textarea'),notice=$('output'),count=$('.count'),field=$('.field'),voicePane=$('.voicePane')
  const take=$('.take'),status=$('.status'),rec=$<HTMLButtonElement>('.rec'),timer=$('.timer'),clipBox=$('.clip'),player=$<HTMLAudioElement>('.clip audio')
  const send=$<HTMLButtonElement>('.send'),sendLabel=$('.send span'),sendKey=$('.send kbd'),closeKey=$('.escKey')
  const thumb=$<HTMLImageElement>('.shot'),shotChip=$('.shotChip'),clipChip=$('.clipChip'),clipLen=$('.clipLen'),textChip=$<HTMLButtonElement>('.textChip')
  const modeButtons=[...dlg.querySelectorAll<HTMLButtonElement>('.modes button')]
  const surface=document.createElement('canvas'),scratch=()=>document.createElement('canvas') as Surface
  let encode:ReturnType<typeof shotEncoder>|undefined
  const draft=loadDraft(store)
  let nick=''
  let method:InputMethod|undefined=draft.method,here:Spot|undefined,wasPaused=false,relock=false
  text.value=draft.text
  // `chosen` is the player's pick and survives reloads; `mode` may fall back to text for one opening.
  let chosen:Mode='text'
  try{if(store?.getItem(modeKey)==='voice')chosen='voice'}catch{/* Text by default. */}
  let mode=chosen
  const say=(message:string,kind='')=>{notice.textContent=message;notice.className=kind}
  // After a failure the same button sends again.
  const again=(on:boolean)=>{sendLabel.textContent=on?tr('Повторити'):tr('Надіслати')}
  const offerAi=aiContribute(ui)
  let written=''
  const keep=()=>saveDraft(store,{text:text.value,method})
  function counter(){
    const n=[...text.value].length
    count.hidden=n<countFrom
    count.textContent=n+' / '+maxText
    const snippet=text.value.trim().replace(/\s+/g,' ')
    textChip.hidden=mode==='text'||!snippet
    textChip.textContent=snippet.length>28?snippet.slice(0,27)+'…':snippet
  }
  const labels:Record<RecState,[string,string]>={starting:[tr('Вмикаємо мікрофон…'),tr('Скасувати запис')],recording:[tr('Слухаю'),tr('Зупинити запис')],
    ready:[tr('Голосове готове'),''],idle:[tr('Натисніть і розкажіть'),tr('Записати голос')]}
  const recorder=voiceRecorder(recorderEnv(window),{
    state:paint,
    tick(sec){timer.textContent=clock(sec)+' / '+clock(maxAudioSec)},
    error(message){flow.error(message)},
    // The ring around the button follows the voice; a flat ring and «Не чую звуку» say the microphone is silent.
    // Without a meter (no Web Audio) the button keeps its plain pulse.
    level(v){take.setAttribute('data-metered','');take.style.setProperty('--level',v.toFixed(2))},
    quiet(on){
      take.toggleAttribute('data-quiet',on)
      status.textContent=on?tr('Не чую звуку'):labels[recorder.state][0]
      if(on)say(quietNote,'error')
      else if(notice.textContent===quietNote)say('')
    }
  })
  function paint(state:RecState){
    take.dataset.state=state
    // A good take needs no words beside its player; a silent one does.
    take.toggleAttribute('data-silent',state==='ready'&&!!recorder.clip?.silent)
    status.textContent=state==='ready'&&recorder.clip?.silent?tr('Запис без звуку'):labels[state][0]
    rec.setAttribute('aria-label',labels[state][1])
    rec.hidden=state==='ready'
    if(state!=='recording')timer.textContent=''
    showClip()
  }
  function showClip(){
    const clip=recorder.clip
    clipBox.hidden=!clip
    clipChip.hidden=!clip||mode==='voice'
    if(!clip){player.removeAttribute('src');player.load?.();return}
    clipLen.textContent=tr('Голосове ')+clock(clip.durationSec)
    if(mode!=='voice')return
    const url=recorder.preview()
    if(url&&player.getAttribute('src')!==url)player.src=url
  }
  function hideClip(){
    player.pause?.();player.removeAttribute('src');player.load?.()
    recorder.unpreview()
  }
  function paintMode(){
    for(const b of modeButtons){
      b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
      // Only the other way is offered.
      b.hidden=b.dataset.mode===mode
    }
    voicePane.hidden=mode!=='voice'
    field.hidden=mode!=='text'
    if(mode==='text')hideClip()
    counter();showClip()
  }
  function focusText(){
    text.focus()
    text.setSelectionRange(text.value.length,text.value.length)
  }
  // `remember` is false when the form falls back to text on its own (no microphone, nothing to send).
  function setMode(next:Mode,remember=true){
    if(remember){
      chosen=next
      try{store?.setItem(modeKey,next)}catch{/* Remembered for this page only. */}
    }
    const changed=next!==mode
    mode=next
    if(changed&&next==='text'){
      // A recording the player switched away from at once was not meant; a longer one stays attached.
      if(recorder.state==='starting'||recorder.state==='recording'&&recorder.seconds<strayAudioSec)void recorder.cancel()
      else if(recorder.state==='recording')void recorder.stop()
    }
    paintMode()
    if(next==='text'){focusText();return}
    // Picking «Голос» is the gesture that starts the recording.
    if(changed&&dlg.open&&recorder.state==='idle'&&!recorder.clip)record()
    take.focus()
  }
  for(const b of modeButtons)b.onclick=()=>setMode(b.dataset.mode as Mode)
  paint(recorder.state)
  if(!recorder.supported){const voice=modeButtons.find(b=>b.dataset.mode==='voice')!;voice.disabled=true;voice.title=tr('Запис голосу недоступний у цьому браузері')}
  const flow=requestFlow(recorder,async request=>{
    here??=place()
    written=request.text
    keep()
    const clip=request.clip
    let audio:Audio|undefined
    if(clip)audio={dataUrl:await dataUrl(clip.blob,clip.mime),mime:clip.mime,durationSec:clip.durationSec,sizeBytes:clip.sizeBytes}
    // Without dictation the speech language is found at transcription; this is the interface language.
    const body=payload(request.text,request.method,here,document.documentElement.lang||'uk',{playerName:nick,userAgent:navigator.userAgent,clientVersion:revision,audio,sender:senderId(store)})
    // The picture shrinks to the room the voice note and the text leave.
    const shot=photo?shotEncoder(withPhoto(photo,encode?surface:undefined),scratch):encode
    // The relay also limits the decoded image to 100 KB.
    const outgoing=shot?attachShot(body,room=>fitShot(shot,sink?.kind==='relay'?Math.min(room,133_350):room)):body
    if(photo&&!outgoing.screenshot)return {state:'failed',message:tr('Знімок завеликий')}
    return submit(sink,outgoing,store,fetch.bind(window),!!photo)
  },{
    text:()=>text.value,
    method:()=>method,
    manual:()=>setMode('text',false),
    say,
    busy(on){send.disabled=pick.disabled=on;dlg.classList.toggle('busy',on);if(on)again(false)},
    failed(message,reason){telemetry?.fault('request',undefined,'',reason);say(message,'error');again(true)},
    sent(result){
      telemetry?.used('request',result.state==='sent'?'sent':'queued')
      window.dispatchEvent(new Event('zp-request-sent'))
      text.value='';method=undefined;keep();counter()
      close()
      const thanks=result.state==='sent'?tr('Запит надіслано. Дякуємо!'):tr('Запит збережено на пристрої. Надішлемо, коли буде зв’язок')
      // The AI works from words: a voice note alone gives it nothing to read.
      if(written)offerAi(thanks,{text:written,place:here,nick,issue:result.state==='sent'?issueFromRequest(result.id):undefined})
      else ui.toast(thanks)
    }
  })
  const record=()=>{hideClip();say('');void recorder.start()}
  rec.onclick=()=>{if(recorder.state==='idle')record();else void recorder.stop()}
  $('.drop').onclick=()=>{hideClip();recorder.discard();showClip();rec.focus()}
  $('.again').onclick=()=>{recorder.discard();record()}
  $('.unclip').onclick=()=>{hideClip();recorder.discard();showClip();focusText()}
  const file=$<HTMLInputElement>('input[type=file]'),pick=$<HTMLButtonElement>('.pickPhoto')
  const photoChip=$('.photoChip'),preview=$<HTMLImageElement>('.photoChip img')
  let photo:HTMLCanvasElement|undefined,loading:File|undefined
  function clearPhoto(){
    loading=photo=undefined
    preview.removeAttribute('src')
    photoChip.hidden=true
    pick.hidden=send.disabled=pick.disabled=false
    dlg.classList.remove('dragging')
  }
  async function attach(files:ArrayLike<File>){
    if(!dlg.open||flow.sending||loading||!files.length)return
    if(files.length!==1){say(tr('Виберіть одне фото'),'error');return}
    const selected=loading=files[0]
    send.disabled=pick.disabled=true
    try{
      const result=await readPhoto(selected)
      if(loading!==selected)return
      preview.src=result.toDataURL('image/jpeg',shotQuality)
      photo=result
      pick.hidden=true
      photoChip.hidden=false
      say('')
    }catch{if(loading===selected)say(tr('Некоректний знімок'),'error')}
    finally{if(loading===selected){loading=undefined;send.disabled=pick.disabled=false}}
  }
  pick.onclick=()=>file.click()
  file.onchange=()=>{if(file.files)void attach(file.files);file.value=''}
  dlg.ondragover=e=>{
    if(!e.dataTransfer?.types.includes('Files'))return
    e.preventDefault()
    dlg.classList.add('dragging')
  }
  dlg.ondragleave=e=>{if(!dlg.contains(e.relatedTarget as Node|null))dlg.classList.remove('dragging')}
  dlg.ondrop=e=>{
    dlg.classList.remove('dragging')
    if(!e.dataTransfer?.files.length)return
    e.preventDefault()
    void attach(e.dataTransfer.files)
  }
  // Listen on window so Ctrl+V / Cmd+V attaches a clipboard screenshot even when focus is outside the textarea.
  window.addEventListener('paste',e=>{
    if(!dlg.open)return
    const images=pastedImages(e.clipboardData)
    if(!images.length)return
    e.preventDefault()
    void attach(images)
  })
  $('.unphoto').onclick=()=>{if(!flow.sending){clearPhoto();pick.focus()}}
  $('.unshot').onclick=()=>{if(flow.sending)return;forget();if(mode==='text')focusText();else take.focus()}
  textChip.onclick=()=>setMode('text')
  text.oninput=()=>{method=mergeMethod(method,'text');keep();counter()}
  function place(){
    const p=ui.player,street=p.world.street(p.x,p.z,true,true).edge?.r.name
    const hud=document.getElementById('name')?.textContent??''
    return spot(p,models[carIndex(p)],street,hud===tr('Запоріжжя')||hud===placeName(street??'')?undefined:hud)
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
      thumb.src=shot.dataUrl;shotChip.hidden=false
    })
  }
  // The cross on the picture chip, or closing: the request goes without it.
  function forget(){encode=undefined;shotChip.hidden=true;thumb.removeAttribute('src')}
  // A/B only mean something with a pad in hand.
  function hints(){
    const pad=[...navigator.getGamepads?.()??[]].some(Boolean)
sendKey.textContent=pad?'A':'Enter'
    closeKey.textContent=pad?'B':'Esc'
  }
  function open(){
    if(dlg.open||document.getElementById('loading'))return
    withTerms('request',locked=>compose(locked),ui)
  }
  function compose(locked:boolean){
    snap()
    // Capture where the player stands now, not where the car rolls to.
    here=place()
    $('.spot').textContent=placeName(here.street??here.district??townName(town))
    $('.exact').textContent=placeName(placeLine(here))
    // The notice names exactly what will be sent, so the nickname is read once per opening.
    nick=savedNick()
$('.signed').textContent=nick?tr('Голос, текст, кадр, фото, місце й нікнейм ')+nick+tr(' побачать усі на GitHub. Не називайте справжніх імен.'):
      tr('Голос, текст, кадр, фото й місце побачать усі на GitHub, без вашого імені. Не називайте себе та інших людей.')
    ui.release()
    relock=locked
    if(document.pointerLockElement)document.exitPointerLock()
    wasPaused=ui.paused;ui.paused=true
    document.body.classList.remove('clean')
    say(sink?'':tr('Надсилання вимкнено: запит збережеться на цьому пристрої'));again(false)
    hints()
    mode=chosen
    paintMode()
    dlg.showModal()
    if(mode==='text')focusText()
    else take.focus()
    // Recording starts inside the I press or tap, so the permission prompt is tied to it.
    // Without a recorder the flow says so and falls back to text.
    flow.open(mode==='voice')
    void deliver()
  }
  function close(){
    // A request on its way finishes first.
    if(!dlg.open||flow.sending)return
    // Nothing is sent: the recording is dropped and the microphone freed; typed text stays as a draft.
    flow.cancel()
    keep()
    hideClip()
    forget()
    clearPhoto()
    dlg.close()
    // A field left focused in the closed form would swallow the game's keys.
    if(dlg.contains(document.activeElement))(document.activeElement as HTMLElement).blur()
    // Resume at once: the next key after Escape already drives.
    ui.paused=wasPaused||!!document.querySelector('dialog[open]');ui.last=0
    if(relock&&!ui.paused&&document.hasFocus())document.getElementById('game')?.requestPointerLock?.()?.catch(()=>ui.toast(tr('Огляд мишею обмежено вікном')))
    relock=false
  }
  dlg.oncancel=e=>{e.preventDefault();close()}
  dlg.onclick=e=>{if(e.target===dlg)close()}
  $('.close').onclick=close
  let flushing:Promise<void>|undefined
  // One pass at a time so a queued request is never sent twice.
  function deliver(){
    return flushing??=flush(sink,store,fetch.bind(window)).then(sent=>{
      if(sent)ui.toast(tr('Надіслано збережених запитів: ')+sent)
    }).finally(()=>{flushing=undefined})
  }
  const go=()=>loading||flow.sending?undefined:flow.submit()
  dlg.querySelector('form')!.onsubmit=e=>{e.preventDefault();void go()}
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
    if(b)b.onclick=()=>open()
  }
  void deliver()
}

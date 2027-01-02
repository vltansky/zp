import {tr} from './i18n.ts'
import {closeMark} from './cardKeys.ts'
import {icon} from './controlIcons.ts'
import {telemetry} from './telemetry.ts'

// The same microphone and radio drawings as the buttons on the screen.
const mic='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/></svg>'
const radio='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9l16-6"/><rect x="2" y="8" width="20" height="13" rx="3"/><circle cx="8" cy="14.5" r="3"/><path d="M14 13h5m-5 3h3"/></svg>'
const updatesUrl='https://t.me/misto_ua_updates'
const guideKey='zp-controls-guide'
const voiceGuideKey='zp-voice-guide'

type Row={keys:string;label:string;text:string;mic?:boolean}
function guideRows(touch:boolean):Row[]{
  if(touch)return [
    {keys:icon('walk'),label:tr('Рух'),text:tr('Лівий джойстик — рух, праворуч проведіть пальцем, щоб озирнутися')},
    {keys:mic,label:tr('Мікрофон'),text:tr('Кругла кнопка мікрофона вгорі праворуч. Ще одне натискання вимикає його'),mic:true},
    {keys:radio,label:tr('Радіо'),text:tr('У зупиненому авто — кнопка радіо, там є вимкнення. Або меню → Налаштування')},
    {keys:icon('camera'),label:tr('Камера'),text:tr('У зупиненому авто — кнопка камери: вид із салону або ззовні. Пішки — від першої особи')},
    {keys:icon('chat'),label:tr('Чат'),text:tr('Чат у верхньому куті. Сховати його: меню → Налаштування → «Чат на екрані»')},
    {keys:icon('map'),label:tr('Мапа'),text:tr('Торкніться місця на мапі, потім «Перейти», щоб переміститися')}
  ]
  return [
    {keys:'~',label:tr('Мікрофон'),text:tr('Натисніть або утримуйте. Клавіша ліворуч від 1'),mic:true},
    {keys:'R',label:tr('Радіо'),text:tr('Натисніть, щоб змінити станцію; утримуйте, щоб вибрати або вимкнути')},
    {keys:'Z',label:tr('Камера'),text:tr('В авто: вид із салону або ззовні. Пішки ви дивитеся очима персонажа')},
    {keys:'T',label:tr('Чат'),text:tr('Enter — надіслати, Esc — закрити. [ — сховати або показати повідомлення')},
    {keys:'M',label:tr('Мапа'),text:tr('Клацніть на мапі, щоб переміститися туди')}
  ]
}

type Host={touch:boolean;paused:boolean;operator?:unknown;photo?:{active:boolean}}
const read=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}}
const save=(key:string,value='1')=>{try{localStorage.setItem(key,value)}catch{/* This visit still shows it only once. */}}

// A small card on the first visit. It never pauses the game or takes the focus.
// The same list stays at the top of Menu → Controls.
export function controlsGuide(host:Host){
  const ui=document.getElementById('ui')!,touch=host.touch
  const list='<dl>'+guideRows(touch).map(row=>'<div'+(row.mic?' class="guideMic"':'')+'><dt><span class="guideKey">'+(touch?row.keys:'<kbd>'+row.keys+'</kbd>')+'</span><b>'+row.label+'</b></dt><dd>'+row.text+'</dd></div>').join('')+'</dl>'
  const saved=document.createElement('div')
  saved.id='controlsGuideHelp'
  saved.className='controlsGuideList'
  saved.innerHTML='<h4>'+tr('Підказки для початку')+'</h4>'+list+
    '<a href="'+updatesUrl+'" target="_blank" rel="noopener">'+icon('send')+tr('Новини в Telegram')+'</a>'
  document.querySelector('#pane-controls > h3')?.after(saved)

  const card=document.createElement('section')
  card.id='controlsGuide'
  card.className='controlsGuideList'
  card.setAttribute('aria-label',tr('Підказки для початку'))
  card.hidden=true
  card.innerHTML='<header><b>'+tr('Підказки для початку')+'</b><button type="button" aria-label="'+tr('Закрити підказку')+'">'+closeMark(touch)+'</button></header>'+list+
    '<footer>'+(touch?tr('Ці підказки завжди є тут: Меню → Керування'):'<kbd>K</kbd> '+tr('Усі клавіші')+' · <kbd>⌫</kbd> '+tr('Backspace — закрити'))+'</footer>'
  const nudge=document.createElement('div')
  nudge.id='voiceGuide'
  nudge.setAttribute('role','status')
  nudge.hidden=true
  nudge.innerHTML=mic+'<span>'+(touch
    ?tr('Можна говорити з гравцями поруч: торкніться мікрофона вгорі праворуч')
    :tr('Можна говорити з гравцями поруч: натисніть ~ (клавіша ліворуч від 1)'))+'</span>'
  ui.append(card,nudge)

  let shown=!!read(guideKey),initial=shown?0:-1000
  let nudged=!!read(voiceGuideKey)||read('zp-listen')==='off'
  let nudgeTime=0,wait=0
  const tick=500
  let timer=0
  const finish=()=>{
    if(shown&&card.hidden&&nudged&&nudge.hidden){
      clearInterval(timer)
      document.removeEventListener('click',usedVoice,true)
      window.removeEventListener('storage',synced)
    }
  }
  function hideCard(how:string){
    if(card.hidden)return
    card.hidden=true
    telemetry?.used('controls-guide',how)
    finish()
  }
  function usedVoice(e:Event){
    if(!(e.target instanceof Element)||!e.target.closest('#voiceMic'))return
    markVoice()
  }
  function markVoice(){
    save(voiceGuideKey,'used')
    nudged=true
    nudge.hidden=true
    finish()
  }
  function synced(e:StorageEvent){
    if(e.key===guideKey&&e.newValue)shown=true
    if(e.key===voiceGuideKey&&e.newValue){nudged=true;nudge.hidden=true}
  }
  const close=card.querySelector('button')!
  close.onpointerdown=e=>e.preventDefault()
  close.onclick=()=>hideCard('closed')

  const covered=()=>host.paused||!!host.operator||!!host.photo?.active||document.hidden||
    !!document.getElementById('loading')||!!document.querySelector('dialog[open]')||
    document.body.classList.contains('photograph')||document.body.classList.contains('clean')||
    document.body.classList.contains('gaming')||
    // One card at a time: an event or the stadium speaks first, the guide waits.
    [...document.querySelectorAll('#news>:is(.newsCard,.matchGuide)')].some(e=>e.checkVisibility({visibilityProperty:true}))

  if(shown&&nudged)return
  document.addEventListener('click',usedVoice,true)
  window.addEventListener('storage',synced)
  timer=window.setInterval(()=>{
    const mic=document.getElementById('voiceMic')
    if(mic&&(mic.classList.contains('waiting')||mic.getAttribute('aria-pressed')==='true')&&read(voiceGuideKey)!=='used')markVoice()
    const off=covered()
    card.classList.toggle('covered',off)
    nudge.classList.toggle('covered',off)
    if(off)return
    if(!shown){
      initial+=tick
      if(initial>=0){
        shown=true
        initial=0
        save(guideKey)
        card.hidden=false
        telemetry?.used('controls-guide','shown')
      }
      return
    }
    if(!card.hidden){
      initial+=tick
      if(initial>=(touch?30000:25000))hideCard('timeout')
      return
    }
    if(!nudge.hidden){
      nudgeTime+=tick
      const other=document.getElementById('voiceHint')
      if(nudgeTime>=8000||!mic||mic.hidden||other&&!other.hidden||read('zp-listen')==='off'){
        nudge.hidden=true
        finish()
      }
      return
    }
    if(!nudged){
      if(read('zp-listen')==='off'){nudged=true;finish();return}
      wait+=tick
      const other=document.getElementById('voiceHint')
      if(wait>=20000&&mic&&!mic.hidden&&mic.checkVisibility?.()!==false&&(!other||other.hidden)&&
        !document.querySelector('#cityChat.writing')){
        nudged=true
        save(voiceGuideKey,'shown')
        nudge.hidden=false
        telemetry?.used('controls-guide','voice')
      }
    }
    finish()
  },tick)
}

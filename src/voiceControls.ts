import {closeMark,plainKey} from './cardKeys.ts'
import {tr} from './i18n.ts'

// Left of the digit 1. An ISO keyboard calls that key or its neighbour IntlBackslash.
export const micKey=(e:KeyboardEvent)=>e.code==='Backquote'||e.code==='IntlBackslash'

const paths={
  mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6',
  off:'M9 5a3 3 0 0 1 6 1v5M9 9v3a3 3 0 0 0 5 2M5 11a7 7 0 0 0 12 5M19 11v1M12 18v3M9 21h6M3 3l18 18',
  wave:'M3 10v4M7 6v12M12 3v18M17 8v8M21 10v4'
}
const icon=(key:keyof typeof paths)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>'

export function voiceControls(touch:boolean,display:(name:string)=>string,muted:Set<string>,
  change:(name:string,report:boolean)=>void){
  const news=document.getElementById('news')!
  // One button. A phone keeps it beside «Запросити зміни», a computer above the map.
  const bar=touch?document.getElementById('bar')!:document.createElement('div')
  if(!touch){
    bar.id='voiceBar'
    document.getElementById('radar')!.before(bar)
  }
  function button(parent:Element,label:string){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=label
    parent.append(b)
    return b
  }
  const mic=button(bar,'')
  mic.id='voiceMic'
  if(touch){
    // The neighbour's width follows the language and the text size.
    const ask=document.getElementById('requestHud')!
    new ResizeObserver(()=>bar.style.setProperty('--ask',ask.offsetWidth+'px')).observe(ask)
  }
  const listen=document.getElementById('voiceListen') as HTMLInputElement
  // The player can hide the HUD, open the phone composer or enter a
  // passenger view while speaking. Always keep a reachable stop action.
  const stop=button(document.body,tr('Вимкнути мікрофон')+' ×')
  stop.id='voiceStop'
  if(!touch)stop.insertAdjacentHTML('beforeend',' <kbd>~</kbd>')
  stop.hidden=true
  stop.onclick=()=>mic.click()
  let safety=0
  function checkMic(){
    stop.hidden=mic.checkVisibility?.({visibilityProperty:true,opacityProperty:true})??false
  }
  const area=document.createElement('div')
  area.id='voiceArea'
  if(touch)news.append(area)
  else bar.prepend(area)
  const hint=document.createElement('div')
  hint.id='voiceHint'
  hint.className='newsCard'
  hint.setAttribute('role','status')
  hint.innerHTML=icon('wave')+'<span><small>'+tr('Ваш мікрофон вимкнено')+'</small><b>'+tr('Поруч говорять')+'</b></span>'
  news.append(hint)
  const join=button(hint,tr('Слухати')),dismiss=button(hint,'')
  join.className='go'
  if(!touch)join.insertAdjacentHTML('afterbegin','<kbd>Y</kbd>')
  dismiss.className='x'
  dismiss.innerHTML=closeMark(touch)
  dismiss.setAttribute('aria-label',tr('Не пропонувати голосовий чат'))
  // The two closest voices. The first also leads to everyone heard lately.
  const chips=[0,1].map(i=>{
    const b=button(area,'')
    b.className='newsChip'
    b.innerHTML=icon('wave')+'<span></span><small></small>'+(touch||i?'':'<kbd>]</kbd>')
    b.hidden=true
    if(!i)b.id='voiceSpeaker'
    b.onclick=()=>menu.hidden?open():close()
    return {b,name:b.querySelector('span')!,far:b.querySelector('small')!}
  })
  const speaker=chips[0].b
  const menu=document.createElement('div')
  menu.id='voicePeople'
  area.append(menu)
  hint.hidden=menu.hidden=true
  const recent=new Map<string,number>()
  let hintTimer=0
  function answer(e:KeyboardEvent){
    if(e.code!=='KeyY'||!plainKey(e)||!join.checkVisibility?.({visibilityProperty:true}))return
    e.preventDefault();e.stopImmediatePropagation()
    join.click()
  }
  function hideHint(){
    clearTimeout(hintTimer)
    hint.hidden=true
    window.removeEventListener('keydown',answer,true)
  }
  function showHint(){
    hint.hidden=false
    hintTimer=window.setTimeout(hideHint,9000)
    window.addEventListener('keydown',answer,true)
  }
  function close(){
    menu.hidden=true
    speaker.setAttribute('aria-expanded','false')
  }
  function open(){
    menu.replaceChildren()
    const names=new Set([...recent.keys(),...muted])
    for(const [i,name] of [...names].entries()){
      const row=document.createElement('div'),label=document.createElement('b')
      label.textContent=display(name)
      row.append(label)
      const toggle=button(row,muted.has(name)?tr('Повернути голос'):tr('Не чути'))
      toggle.onclick=()=>{change(name,false);close()}
      const flag=button(row,'⚑')
      flag.title=tr('Поскаржитися')
      flag.setAttribute('aria-label',flag.title+' · '+display(name))
      flag.onclick=()=>{change(name,true);close()}
      if(!touch&&i<4){
        toggle.insertAdjacentHTML('beforeend','<kbd>'+(i*2+1)+'</kbd>')
        flag.insertAdjacentHTML('beforeend','<kbd>'+(i*2+2)+'</kbd>')
      }
      menu.append(row)
    }
    const all=button(menu,tr('Не чути нікого'))
    if(!touch)all.insertAdjacentHTML('beforeend','<kbd>0</kbd>')
    all.onclick=()=>listen.click()
    menu.hidden=false
    speaker.setAttribute('aria-expanded','true')
  }
  document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!area.contains(e.target as Node))close()},true)
  // The pointer belongs to the view, so the list of voices answers to the keys on it.
  if(!touch)window.addEventListener('keydown',e=>{
    if(!plainKey(e))return
    const shown=(b:HTMLElement)=>b.checkVisibility({visibilityProperty:true})
    const digit=menu.hidden||!shown(menu)?undefined:/^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1]
    if(e.code==='BracketRight'&&shown(speaker))speaker.click()
    else if(digit==='0')menu.querySelector<HTMLElement>(':scope>button')!.click()
    else if(digit)menu.querySelectorAll<HTMLElement>('div>button')[+digit-1]?.click()
    else if(e.code==='Backspace'&&!menu.hidden&&shown(menu))close()
    else return
    e.preventDefault();e.stopImmediatePropagation()
  },true)
  menu.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();close();speaker.focus()}}
  function noteHeard(name:string,now:number){recent.set(name,now)}
  function active(voices:readonly {name:string;metres:number}[],now:number){
    for(const [key,at] of recent)if(now-at>12000)recent.delete(key)
    for(const [i,{b,name,far}] of chips.entries()){
      const v=voices[i],text=v?display(v.name):!i&&(recent.size||muted.size)?tr('Голоси поруч'):''
      const metres=v?Math.round(v.metres)+tr(' м'):''
      if(name.textContent!==text)name.textContent=text
      if(far.textContent!==metres)far.textContent=metres
      const hidden=!text&&(!!i||menu.hidden)
      if(b.hidden!==hidden)b.hidden=hidden
      b.classList.toggle('talking',!!v)
    }
  }
  function reset(){
    recent.clear()
    close()
    hideHint()
    for(const {b} of chips)b.hidden=true
  }
  let silent=false,heard:number|undefined
  const live=()=>silent?tr('Звуку немає'):heard===undefined?tr('Мікрофон увімкнено'):
    heard?tr('Вас чути')+': '+heard:tr('Поруч ніхто не чує')
  // A phone shows only the icon, so the same answer fits in a corner badge.
  function show(){
    const span=mic.querySelector('span')
    if(!span||mic.getAttribute('aria-pressed')!=='true')return delete mic.dataset.heard
    span.textContent=live()
    mic.dataset.heard=silent?'!':String(heard??'')
  }
  function status(nothing:boolean,count?:number){
    silent=nothing
    heard=count
    show()
  }
  // The ring around the button follows the voice, so the player sees the mic working.
  function level(peak:number){
    mic.style.setProperty('--level',Math.min(1,Math.sqrt(peak*3)).toFixed(2))
  }
  function render(available:boolean,on:boolean,waiting:boolean,talking:boolean){
    mic.hidden=listen.closest('label')!.hidden=!available
    listen.checked=on
    const what=waiting?tr('Скасувати'):talking?live():tr('Говорити')
    mic.innerHTML=icon(talking?'mic':'off')+'<span>'+what+'</span>'+(touch?'':'<kbd>~</kbd>')
    mic.title=waiting?tr('Скасувати'):talking?tr('Вимкнути мікрофон'):tr('Увімкнути мікрофон · до 100 м')
    mic.setAttribute('aria-label',mic.title)
    mic.setAttribute('aria-pressed',String(talking))
    show()
    if(!talking)level(0)
    mic.classList.toggle('waiting',waiting)
    clearInterval(safety)
    stop.hidden=true
    if(talking){checkMic();safety=window.setInterval(checkMic,300)}
    if(!on)reset()
  }
  render(false,false,false,false)
  return {listen,mic,join,dismiss,showHint,hideHint,heard:noteHeard,active,render,reset,status,level}
}

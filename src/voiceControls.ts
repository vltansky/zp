import {tr} from './i18n.ts'

const paths={
  listen:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q6 7 0 14',
  silent:'M3 9h4l5-5v16l-5-5H3z M16 10l5 5m0-5-5 5',
  mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6',
  off:'M9 5a3 3 0 0 1 6 1v5M9 9v3a3 3 0 0 0 5 2M5 11a7 7 0 0 0 12 5M19 11v1M12 18v3M9 21h6M3 3l18 18',
  wave:'M3 10v4M7 6v12M12 3v18M17 8v8M21 10v4'
}
const icon=(key:keyof typeof paths)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>'

export function voiceControls(touch:boolean,display:(name:string)=>string,muted:Set<string>,
  change:(name:string,report:boolean)=>void){
  // Desktop chat fades on idle. Keep voice discoverable independently.
  const bar=touch?document.querySelector('.phoneChatRow')!:document.createElement('div')
  if(!touch){
    bar.id='voiceBar'
    document.querySelector('.cityBar')!.before(bar)
  }
  function button(parent:Element,label:string){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=label
    parent.append(b)
    return b
  }
  const listen=button(bar,''),mic=button(bar,'')
  listen.className=mic.className='cityVoice'
  listen.id='voiceListen'
  mic.id='voiceMic'
  // The player can hide the HUD, open the phone composer or enter a
  // passenger view while speaking. Always keep a reachable stop action.
  const stop=button(document.body,tr('Вимкнути мікрофон')+' ×')
  stop.id='voiceStop'
  stop.hidden=true
  stop.onclick=()=>mic.click()
  let safety=0
  function checkMic(){
    stop.hidden=mic.checkVisibility?.({visibilityProperty:true,opacityProperty:true})??false
  }
  const area=document.createElement('div')
  area.id='voiceArea'
  bar.after(area)
  const hint=document.createElement('div')
  hint.id='voiceHint'
  hint.innerHTML='<b>'+tr('Поруч говорять')+'<small>'+tr('До 100 м · Мікрофон вимкнено')+'</small></b>'
  area.append(hint)
  const join=button(hint,tr('Слухати')),dismiss=button(hint,'×')
  dismiss.setAttribute('aria-label',tr('Не пропонувати голосовий чат'))
  const speaker=button(area,'')
  speaker.id='voiceSpeaker'
  speaker.innerHTML=icon('wave')+'<span></span>···'
  const menu=document.createElement('div')
  menu.id='voicePeople'
  area.append(menu)
  hint.hidden=speaker.hidden=menu.hidden=true
  const recent=new Map<string,number>()
  const speakerLabel=speaker.querySelector('span')!
  let hintTimer=0
  function hideHint(){
    clearTimeout(hintTimer)
    hint.hidden=true
  }
  function showHint(){
    hint.hidden=false
    hintTimer=window.setTimeout(hideHint,7000)
  }
  function close(){
    menu.hidden=true
    speaker.setAttribute('aria-expanded','false')
  }
  function open(){
    menu.replaceChildren()
    const names=new Set([...recent.keys(),...muted])
    for(const name of names){
      const row=document.createElement('div'),label=document.createElement('b')
      label.textContent=display(name)
      row.append(label)
      const toggle=button(row,muted.has(name)?tr('Повернути голос'):tr('Не чути'))
      toggle.onclick=()=>{change(name,false);close()}
      const flag=button(row,'⚑')
      flag.title=tr('Поскаржитися')
      flag.setAttribute('aria-label',flag.title+' · '+display(name))
      flag.onclick=()=>{change(name,true);close()}
      menu.append(row)
    }
    menu.hidden=false
    speaker.setAttribute('aria-expanded','true')
  }
  speaker.onclick=()=>menu.hidden?open():close()
  document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!area.contains(e.target as Node))close()},true)
  menu.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();close();speaker.focus()}}
  function heard(name:string,now:number){recent.set(name,now)}
  function active(name:string|undefined,metres:number,now:number){
    for(const [key,at] of recent)if(now-at>12000)recent.delete(key)
    const text=name?display(name)+' · '+Math.round(metres)+tr(' м'):
      recent.size||muted.size?tr('Голоси поруч'):''
    if(speakerLabel.textContent!==text)speakerLabel.textContent=text
    const hidden=!text&&menu.hidden
    if(speaker.hidden!==hidden)speaker.hidden=hidden
    speaker.classList.toggle('talking',!!name)
  }
  function reset(){
    recent.clear()
    close()
    hideHint()
    speaker.hidden=true
  }
  function render(available:boolean,on:boolean,waiting:boolean,live:boolean){
    listen.hidden=mic.hidden=!available
    listen.innerHTML=icon(on?'listen':'silent')+'<span>'+tr('Голос')+'</span>'
    listen.title=on?tr('Вимкнути голосовий чат'):tr('Слухати гравців у радіусі 100 м')
    listen.setAttribute('aria-label',listen.title)
    listen.setAttribute('aria-pressed',String(on))
    mic.innerHTML=icon(live?'mic':'off')+(waiting?tr('Скасувати'):live?tr('Вимкнути'):tr('Говорити'))
    mic.title=waiting?tr('Скасувати'):live?tr('Вимкнути мікрофон'):tr('Увімкнути мікрофон · до 100 м')
    mic.setAttribute('aria-label',mic.title)
    mic.setAttribute('aria-pressed',String(live))
    clearInterval(safety)
    stop.hidden=true
    if(live){checkMic();safety=window.setInterval(checkMic,300)}
    if(!on)reset()
  }
  render(false,false,false,false)
  return {listen,mic,join,dismiss,showHint,hideHint,heard,active,render,reset}
}

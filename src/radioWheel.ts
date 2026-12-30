import {tr} from './i18n.ts'
import type {radio} from './radio.ts'

// Keep the settings selector as the source of station order, names and tuning.
export function radioWheel(music:ReturnType<typeof radio>,pause:(active:boolean)=>void){
  const select=document.querySelector<HTMLSelectElement>('#station')!
  const groups=[...select.querySelectorAll('optgroup')]
  const labels:Record<string,string>={
    'live-10':tr('Хіт FM'),'live-0':tr('Хіт UA'),'live-1':'KISS','live-2':'ROKS','live-3':'ROKS\nUA',
    'live-4':tr('Наше'),'live-5':tr('Люкс'),'live-6':'Relax','live-7':'Jazz','live-8':tr('Інді'),'live-9':tr('Гуляй'),
    shovkovytsia:tr('Шовковиця'),zmina:tr('Зміна'),naberezhna:tr('Набережна'),proizd:tr('За проїзд')
  }
  const trigger=document.createElement('button')
  trigger.id='radioBtn'
  trigger.setAttribute('aria-label',tr('Радіо'))
  trigger.setAttribute('aria-haspopup','dialog')
  trigger.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9l16-6"/><rect x="2" y="8" width="20" height="13" rx="3"/><circle cx="8" cy="14.5" r="3"/><path d="M14 13h5m-5 3h3"/></svg>'
  document.getElementById('viewSeat')!.after(trigger)
  const dialog=document.createElement('dialog')
  dialog.id='radioWheel'
  dialog.setAttribute('aria-label',tr('Радіо'))
  dialog.innerHTML=`<div class="dialCenter"><svg aria-hidden="true" viewBox="0 0 32 20"><path d="M2 8v4m5-8v12m5-9v6m5-12v18m5-14v10m5-7v4"/></svg><strong></strong><button id="radioGroup"></button></div>
    <div class="dialRing"></div><button id="radioOff" aria-label="${tr('Вимкнути радіо')}"><svg viewBox="0 0 24 24"><path d="M12 2v10M6 5a9 9 0 1 0 12 0"/></svg></button>
    <button id="radioClose" aria-label="${tr('Закрити')}">×</button>`
  document.body.append(dialog)
  const ring=dialog.querySelector<HTMLElement>('.dialRing')!
  const off=dialog.querySelector<HTMLButtonElement>('#radioOff')!
  const swap=dialog.querySelector<HTMLButtonElement>('#radioGroup')!
  function render(index:number){
    const active=music.current()
    const options=[...groups[index].querySelectorAll('option')]
    const other=1-index
    swap.textContent=groups[other].label+' ›'
    swap.onclick=()=>render(other)
    dialog.querySelector('strong')!.textContent=active?[...select.options].find(o=>o.value===active)?.text??'':tr('Радіо вимкнено')
    off.setAttribute('aria-pressed',String(!active))
    ring.replaceChildren()
    ring.classList.toggle('local',index===1)
    options.forEach((option,i)=>{
      const b=document.createElement('button')
      b.dataset.station=option.value
      b.textContent=labels[option.value]??option.text
      b.setAttribute('aria-label',option.text)
      b.setAttribute('aria-pressed',String(active===option.value))
      b.style.setProperty('--angle',180+(i+1)*360/(options.length+1)+'deg')
      b.onclick=()=>{
        dialog.close()
        select.value=option.value
        select.dispatchEvent(new Event('change'))
      }
      ring.append(b)
    })
  }
  trigger.onclick=()=>{
    if(select.disabled){music.toggle();return}
    const id=music.current()||select.value
    render(groups.findIndex(g=>[...g.children].some(o=>(o as HTMLOptionElement).value===id)))
    pause(true)
    dialog.showModal()
  }
  off.onclick=()=>{if(music.current())music.toggle();dialog.close()}
  dialog.querySelector<HTMLButtonElement>('#radioClose')!.onclick=()=>dialog.close()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  dialog.onkeydown=e=>e.stopPropagation()
  dialog.onclose=()=>pause(false)
}

import {tr} from './i18n.ts'
import type {radio} from './radio.ts'
import {stationLogo} from './radioLogos.ts'

// Keep the settings selector as the source of station order, names and tuning.
export function radioWheel(music:ReturnType<typeof radio>,pause:(active:boolean)=>void){
  const select=document.querySelector<HTMLSelectElement>('#station')!
  const groups=[...select.querySelectorAll('optgroup')]
  const trigger=document.createElement('button')
  trigger.id='radioBtn'
  trigger.setAttribute('aria-label',tr('Радіо'))
  trigger.setAttribute('aria-haspopup','dialog')
  trigger.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9l16-6"/><rect x="2" y="8" width="20" height="13" rx="3"/><circle cx="8" cy="14.5" r="3"/><path d="M14 13h5m-5 3h3"/></svg>'
  document.getElementById('viewSeat')!.after(trigger)
  const dialog=document.createElement('dialog')
  dialog.id='radioWheel'
  dialog.setAttribute('aria-label',tr('Радіо'))
  dialog.innerHTML=`<div class="dialCenter"><div class="dialLogo"></div><strong></strong><button id="radioGroup"></button></div>
    <div class="dialRing"></div><button id="radioOff" aria-label="${tr('Вимкнути радіо')}"><svg viewBox="0 0 24 24"><path d="M12 2v10M6 5a9 9 0 1 0 12 0"/></svg></button>
    <button id="radioClose" aria-label="${tr('Закрити')}">×</button>`
  document.body.append(dialog)
  const ring=dialog.querySelector<HTMLElement>('.dialRing')!
  const waves='<svg class="dialWaves" aria-hidden="true" viewBox="0 0 32 20"><path d="M2 8v4m5-8v12m5-9v6m5-12v18m5-14v10m5-7v4"/></svg>'
  const name=dialog.querySelector('strong')!,logo=dialog.querySelector('.dialLogo')!
  const off=dialog.querySelector<HTMLButtonElement>('#radioOff')!
  const swap=dialog.querySelector<HTMLButtonElement>('#radioGroup')!
  function render(index:number){
    const active=music.current()
    const options=[...groups[index].querySelectorAll('option')]
    const other=1-index
    swap.textContent=groups[other].label+' ›'
    swap.onclick=()=>render(other)
    // The badges carry no names, so the middle spells out the one under the finger.
    const show=(id:string)=>{
      name.textContent=id?[...select.options].find(o=>o.value===id)?.text??'':tr('Радіо вимкнено')
      logo.innerHTML=stationLogo(id)||waves
    }
    show(active)
    off.setAttribute('aria-pressed',String(!active))
    ring.replaceChildren()
    ring.classList.toggle('local',index===1)
    options.forEach((option,i)=>{
      const b=document.createElement('button')
      b.dataset.station=option.value
      b.innerHTML=stationLogo(option.value)||option.text
      b.setAttribute('aria-label',option.text)
      b.setAttribute('aria-pressed',String(active===option.value))
      b.style.setProperty('--angle',180+(i+1)*360/(options.length+1)+'deg')
      b.onpointerenter=b.onfocus=()=>show(option.value)
      b.onpointerleave=b.onblur=()=>show(active)
      b.onclick=()=>{
        dialog.close()
        select.value=option.value
        select.dispatchEvent(new Event('change'))
      }
      ring.append(b)
    })
  }
  const open=()=>{
    if(dialog.open)return
    if(select.disabled){music.toggle();return}
    const id=music.current()||select.value
    render(groups.findIndex(g=>[...g.children].some(o=>(o as HTMLOptionElement).value===id)))
    pause(true)
    dialog.showModal()
    // The mouse needs its cursor back to point at a badge.
    if(document.pointerLockElement)document.exitPointerLock()
  }
  trigger.onclick=open
  // A tap of R steps through the stations, holding it opens the wheel.
  let held=0
  const release=()=>{clearTimeout(held);held=0}
  window.addEventListener('keyup',e=>{
    if(e.code!=='KeyR'||!held)return
    release()
    music.cycle()
  })
  window.addEventListener('blur',release)
  off.onclick=()=>{if(music.current())music.toggle();dialog.close()}
  dialog.querySelector<HTMLButtonElement>('#radioClose')!.onclick=()=>dialog.close()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  dialog.onkeydown=e=>{
    e.stopPropagation()
    if(e.code==='KeyR'&&!e.repeat)dialog.close()
  }
  dialog.onclose=()=>pause(false)
  return {
    press(e:KeyboardEvent){
      if(e.repeat||e.ctrlKey||e.metaKey)return
      release()
      held=window.setTimeout(()=>{held=0;open()},350)
    }
  }
}

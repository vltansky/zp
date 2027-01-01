import {tr} from './i18n.ts'
import type {Controls} from './control.ts'

// Covers the city of a player who left it by doing nothing. Any key, click or
// gamepad button closes it, and that press must not also act in the game.
export function awayNote(ui:Controls,back:()=>void){
  const dialog=document.createElement('dialog'),paused=ui.paused
  dialog.id='awayNote'
  dialog.setAttribute('aria-labelledby','awayTitle')
  dialog.innerHTML=`<h2 id="awayTitle">${tr('Ви відійшли')}</h2>
    <p>${tr('Ваше місце у спільному місті поки вільне для інших. Ви повернетесь туди, де стояли.')}</p>
    <button type="button">${tr('Натисніть, щоб повернутися')}</button>`
  const key=(e:KeyboardEvent)=>{
    if(e.metaKey||e.ctrlKey||e.altKey||['Shift','Control','Alt','Meta'].includes(e.key))return
    e.preventDefault()
    e.stopImmediatePropagation()
    dialog.close()
  }
  dialog.onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{
    window.removeEventListener('keydown',key,true)
    dialog.remove()
    ui.paused=paused||!!document.querySelector('dialog[open]')
    ui.last=0
    back()
  },{once:true})
  window.addEventListener('keydown',key,true)
  if(document.pointerLockElement)document.exitPointerLock()
  ui.release()
  ui.paused=true
  document.getElementById('ui')!.append(dialog)
  dialog.showModal()
}

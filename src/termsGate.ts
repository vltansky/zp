import {tr} from './i18n.ts'
import {accept,agreed,termsLink} from './playerTerms.ts'
import {telemetry} from './telemetry.ts'

/** Asks once. `done` runs inside the click, so a microphone prompt or pointer lock may follow. */
function askTerms(done:(yes:boolean)=>void){
  const dialog=document.createElement('dialog')
  dialog.id='playerTerms'
  dialog.setAttribute('aria-labelledby','termsTitle')
  // The focus starts on the window: a held key of the game must not answer for the player.
  dialog.tabIndex=-1
  dialog.innerHTML=`<h2 id="termsTitle">${tr('Правила спілкування')}</h2>
    <ul><li>${tr('Без погроз, цькування, ненависті та сексуального вмісту.')}</li>
    <li>${tr('Без реклами, шахрайства й чужих особистих даних.')}</li>
    <li>${tr('Чат і голос доступні іншим гравцям, а запити на зміни — усім в інтернеті.')}</li>
    <li>${tr('На порушника можна поскаржитися. Його можуть заглушити або відключити.')}</li></ul>
    <p>${termsLink(tr('Повні умови користування'))}</p>
    <button type="button" class="yes">${tr('Приймаю умови')}</button><button type="button" class="no">${tr('Не зараз')}</button>`
  const close=(yes:boolean)=>{
    if(yes)accept()
    dialog.close()
    dialog.remove()
    done(yes)
  }
  dialog.querySelector<HTMLButtonElement>('.yes')!.onclick=()=>close(true)
  dialog.querySelector<HTMLButtonElement>('.no')!.onclick=()=>close(false)
  dialog.oncancel=e=>{e.preventDefault();close(false)}
  dialog.onkeydown=e=>e.stopPropagation()
  ;(document.getElementById('ui')??document.body).append(dialog)
  dialog.showModal()
  dialog.focus()
}

type Game={paused:boolean;last:number;release():void}
/** Runs `action` at once for a player who accepted the terms, and after the question for the others.
 * `locked` tells whether the mouse was steering the view before the question took it. */
export function withTerms(from:'chat'|'voice'|'request'|'photo'|'creator',action:(locked:boolean)=>void,ui?:Game){
  const locked=!!document.pointerLockElement
  if(agreed())return action(locked)
  if(document.getElementById('playerTerms'))return
  const paused=ui?.paused
  telemetry?.used('terms','ask-'+from)
  if(ui){ui.release();ui.paused=true}
  if(locked)document.exitPointerLock()
  askTerms(yes=>{
    telemetry?.used('terms',(yes?'yes-':'no-')+from)
    if(ui){ui.paused=paused||!!document.querySelector('dialog[open]');ui.last=0}
    if(yes)action(locked)
    else if(locked&&document.hasFocus())document.getElementById('game')?.requestPointerLock?.()?.catch(()=>{})
  })
}

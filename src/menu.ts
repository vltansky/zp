import {tr} from './i18n.ts'
import {savedStart} from './playerProfile.ts'
import {titleMusic} from './radio.ts'
import {visiting} from './portal/gates.ts'
import {focusMenuStep} from './padMenu.ts'

// Keep the original title available explicitly. Default launches go straight to the street.
export const menu=document.createElement('dialog')
menu.id='cityMenu'
menu.setAttribute('aria-label',tr('Запоріжжя'))
menu.innerHTML=`
  <div class="menuContent">
    <svg aria-hidden="true" viewBox="0 0 260 155">
      <defs><path id="zpLetters" fill-rule="evenodd" d="M18 9H123V43L65 105H123V137H15V103L74 41H18ZM130 9H216L237 29V81L217 100H171V137H130ZM171 41V69H194L199 64V46L194 41Z"/></defs>
      <g transform="translate(15 0) skewX(-8)" stroke-linejoin="round">
        <use href="#zpLetters" y="8" fill="#ffa638" stroke="#070f16" stroke-width="15"/>
        <use href="#zpLetters" fill="#fff7df" stroke="#070f16" stroke-width="9" paint-order="stroke"/>
      </g>
    </svg>
    <div class="cityTitle">${tr('Запоріжжя')}</div>
    <div class="choices" hidden>
      <button id="playCity" disabled>${tr('Грати')}</button>
      <button id="cityRequest" class="minor" disabled>${tr('Запросити зміни')}</button>
    </div>
  </div>
  <a id="cityCode" href="https://github.com/vltansky/zp" target="_blank" rel="noopener" title="${tr('Код гри на GitHub')}" aria-label="${tr('Код гри на GitHub')}">
    <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8"/></svg>
  </a>
  <button id="theme" hidden>
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M3 9h4l5-4v14l-5-4H3z"/>
      <path class="waves" d="M16 8q4 4 0 8M19 5q7 7 0 14"/>
      <path class="silent" d="M16 9l6 6m0-6-6 6"/>
    </svg>
  </button>`
document.body.append(menu)
menu.oncancel=e=>e.preventDefault()
const params=new URLSearchParams(location.search)
export const directStart=!location.hash&&!visiting&&!params.has('qa')&&!params.has('menu')
// Read before launch.ts records the first successful launch.
export const firstVisit=directStart&&(()=>{
  try{return !localStorage.getItem('zp-played')}catch{return true}
})()
export const openingId=directStart&&!firstVisit?savedStart():'april'
if(!location.hash&&!visiting&&!params.has('qa')&&params.has('menu'))menu.showModal()
const choices=menu.querySelector<HTMLElement>('.choices')!
if(menu.open)choices.before(document.getElementById('loading')!)
titleMusic(menu)

export function menuReady(skipped=false){
  const loading=document.getElementById('loading'),preview=window.zpArrival
  if(loading&&preview){
    window.zpArrival=undefined
    loading.style.pointerEvents='none'
    loading.style.opacity='0'
    const finish=()=>{loading.remove();preview.dispose()}
    if(skipped)finish()
    else setTimeout(finish,220)
  }else loading?.remove()
  choices.hidden=false
  if(menu.open)document.getElementById('playCity')!.focus()
}

// The title offers only entry and the change request. The map and settings live in the pause menu.
export function connectMenu(play:()=>void){
  const buttons=Array.from(menu.querySelectorAll<HTMLButtonElement>('.choices button'))
  for(const button of buttons){
    button.disabled=false
    button.onpointermove=()=>button.focus()
  }
  menu.querySelector<HTMLButtonElement>('#playCity')!.onclick=()=>{
    menu.close()
    play()
  }
  menu.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||choices.hidden)return
    const step=e.key==='ArrowDown'||e.key==='ArrowRight'?1:e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:0
    if(!step)return
    e.preventDefault()
    focusMenuStep(choices,step)
  }
}

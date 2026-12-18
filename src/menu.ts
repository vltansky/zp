import {canInvite} from './cityInvite.ts'
import {titleMusic} from './radio.ts'

// Show the artwork while the city decodes. Controls take ownership once the
// world exists so a slow launch cannot accept input against a partial scene.
export const menu=document.createElement('dialog')
menu.id='cityMenu'
menu.setAttribute('aria-label','Запоріжжя')
menu.innerHTML=`
  <div class="menuContent">
    <svg aria-hidden="true" viewBox="0 0 260 155">
      <defs><path id="zpLetters" fill-rule="evenodd" d="M18 9H123V43L65 105H123V137H15V103L74 41H18ZM130 9H216L237 29V81L217 100H171V137H130ZM171 41V69H194L199 64V46L194 41Z"/></defs>
      <g transform="translate(15 0) skewX(-8)" stroke-linejoin="round">
        <use href="#zpLetters" y="8" fill="#ffa638" stroke="#070f16" stroke-width="15"/>
        <use href="#zpLetters" fill="#fff7df" stroke="#070f16" stroke-width="9" paint-order="stroke"/>
      </g>
    </svg>
    <div class="cityTitle" lang="uk">Запоріжжя</div>
    <div class="choices" hidden>
      <button id="playCity" disabled>Грати</button>
      <button id="cityMap" disabled>Мапа</button>
      <button id="citySettings" disabled>Налаштування</button>
      ${canInvite?'<button id="inviteCity" disabled>Грати вдвох</button>':''}
      <button id="cityRequest" class="minor" disabled>Запросити зміни</button>
    </div>
  </div>
  <button id="theme" hidden>
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M3 9h4l5-4v14l-5-4H3z"/>
      <path class="waves" d="M16 8q4 4 0 8M19 5q7 7 0 14"/>
      <path class="silent" d="M16 9l6 6m0-6-6 6"/>
    </svg>
  </button>`
document.body.append(menu)
menu.oncancel=e=>e.preventDefault()
if(!location.hash&&!new URLSearchParams(location.search).has('qa'))menu.showModal()
const choices=menu.querySelector<HTMLElement>('.choices')!
if(menu.open)choices.before(document.getElementById('loading')!)
titleMusic(menu)

export function menuReady(){
  document.getElementById('loading')?.remove()
  choices.hidden=false
  if(menu.open&&!document.querySelector('#friendCity[open]'))document.getElementById('playCity')!.focus()
}

export function connectMenu(play:()=>void,map:()=>void,settings:()=>void){
  const buttons=Array.from(menu.querySelectorAll<HTMLButtonElement>('.choices button'))
  const [start,places,options]=buttons
  for(const button of buttons){
    button.disabled=false
    button.onpointermove=()=>button.focus()
  }
  start.onclick=()=>{
    menu.close()
    play()
  }
  places.onclick=map
  options.onclick=settings
  menu.onkeydown=e=>{
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
    e.preventDefault()
    const index=buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[(index+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus()
  }
}

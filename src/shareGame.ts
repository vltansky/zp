import {tr} from './i18n.ts'
import {gameUrl} from './gameUrl.ts'
import {statsSummary} from './playerStats.ts'
import {readSave} from './playerSave.ts'
import {icon} from './controlIcons.ts'

const seen='zp-share-invitation'
let offered=false

export function offerSharing(menu:HTMLDialogElement){
  if(offered)return
  try{
    if(localStorage.getItem(seen)||statsSummary(readSave('zp-stats')??undefined).seconds<300)return
    localStorage.setItem(seen,'1')
  }catch{return}
  offered=true
  const note=document.createElement('section')
  note.id='shareInvitation'
  note.innerHTML=`
    <button aria-label="${tr('Закрити')}">${icon('close')}</button>
    <strong>${tr('Допоможіть розповісти про гру')}</strong>
    <p>${tr('Я відтворюю Запоріжжя, яким його пам’ятаю. Якщо вам тут сподобалося, надішліть гру друзям або поділіться фото в соцмережах. Дякую! Влад')}</p>
    <button data-game>${icon('share')}${typeof navigator.share==='function'?tr('Поділитися грою'):tr('Копіювати посилання')}</button>
    <button data-photo>${icon('camera')}${tr('Зробити фото')}</button>
    <input hidden readonly aria-label="${tr('Посилання на гру')}">`
  menu.querySelector('.quickActions')!.after(note)
  menu.addEventListener('close',()=>note.remove(),{once:true})
  note.querySelector('button')!.onclick=()=>note.remove()
  note.querySelector<HTMLButtonElement>('[data-photo]')!.onclick=()=>document.getElementById('quickPhoto')!.click()
  const button=note.querySelector<HTMLButtonElement>('[data-game]')!
  button.onclick=async()=>{
    if(typeof navigator.share==='function'){
      try{await navigator.share({title:tr('Запоріжжя'),url:gameUrl});return}
      catch(error){if(error instanceof Error&&error.name==='AbortError')return}
    }
    try{await navigator.clipboard.writeText(gameUrl);button.textContent=tr('Посилання скопійовано')}
    catch{
      const input=note.querySelector('input')!
      input.value=gameUrl;input.hidden=false;input.focus();input.select()
    }
  }
}

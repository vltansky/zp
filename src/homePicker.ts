import {savedSpawnChoice,saveSpawnChoice} from './spawnChoice.ts'
import {tr} from './i18n.ts'
import {savedHome,saveHome,type Home} from './homeSave.ts'
import {saveScope} from './playerSave.ts'
import {homePlace} from './homePosition.ts'
import {icon} from './controlIcons.ts'
import type {Player} from './motion.ts'
import type {Hit} from './addressSearch.ts'

export function homePicker(player:Player,search:HTMLDialogElement,openSearch:()=>void){
  const get=(id:string)=>document.getElementById(id)!
  const section=document.createElement('div')
  section.innerHTML=`<h4>${tr('Мій дім')}</h4><div class="actions">
    <button id="homeHere">${icon('homeScreen')}${tr('Зробити це місце домом')}</button>
    <button id="homeSearch">${icon('search')}${tr('Обрати дім за адресою')}</button>
    <button id="homeClear" hidden>${icon('close')}${tr('Забути дім')}</button>
  </div><p role="status" id="homeStatus"></p>`
  get('pane-places').querySelector('.actions')!.after(section)
  const dialog=document.createElement('dialog')
  dialog.id='homeConfirm'
  dialog.setAttribute('aria-labelledby','homeQuestion')
  dialog.innerHTML=`<h3 id="homeQuestion"></h3><p></p><div class="row">
    <button id="homeCancel" autofocus>${tr('Скасувати')}</button><button id="homeSave"></button></div>`
  get('ui').append(dialog)
  dialog.onkeydown=e=>e.stopPropagation()
  get('homeCancel').onclick=()=>dialog.close()
  const refresh=()=>{get('homeClear').hidden=!savedHome()}
  let choosing=false
  function ask(home:Home|null,label:string,onMap=false){
    const message=onMap?get('note'):get('homeStatus')
    if(home&&!homePlace(player.world,home,false)&&!homePlace(player.world,home,true)){
      message.textContent=tr('Немає вільного місця поруч')
      return
    }
    get('homeQuestion').textContent=!home?tr('Забути дім?'):savedHome()?tr('Перенести дім сюди?'):tr('Починати гру тут?')
    dialog.querySelector('p')!.textContent=home?[label,saveScope?tr('Дім збережеться у вашому обліковому записі.'):tr('Дім збережеться лише на цьому пристрої.')].join(' · '):tr('Гра знову починатиметься у звичному місці.')
    const confirm=get('homeSave')
    confirm.textContent=home?tr('Це мій дім'):tr('Забути дім')
    confirm.onclick=()=>{
      try{
        saveHome(home)
        if(home&&savedSpawnChoice())saveSpawnChoice(null)
        message.textContent=home?tr('Дім збережено.'):tr('Дім видалено.')
        refresh()
      }catch{message.textContent=tr('Не вдалося зберегти зміни.')}
      dialog.close()
    }
    dialog.showModal()
  }
  get('homeHere').onclick=()=>{
    const {x,z,yaw}=player
    ask({p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},tr('Поточне місце'))
  }
  get('homeClear').onclick=()=>ask(null,'')
  get('homeSearch').onclick=()=>{
    openSearch()
    choosing=search.open
    if(choosing)search.setAttribute('aria-label',tr('Обрати дім за адресою'))
  }
  search.addEventListener('close',()=>{
    choosing=false
    search.setAttribute('aria-label',tr('Пошук адреси'))
  })
  refresh()
  return {refresh,
    select(hit:Hit){
      if(!choosing)return false
      choosing=false
      search.close()
      const [x,z]=hit.target
      ask({p:[x,z],target:[x,z-1]},hit.label)
      return true
    },
    map(home:Home,label:string){ask(home,label,true)}
  }
}

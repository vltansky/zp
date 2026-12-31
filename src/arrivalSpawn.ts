import {tr} from './i18n.ts'
import {savedHome,saveHome} from './homeSave.ts'
import {savedSpawnChoice,saveSpawnChoice} from './spawnChoice.ts'
import {pointPin,spawnDestination} from './spawnDestination.ts'
import {spawnPicker} from './spawnPicker.ts'
import type {Player} from './motion.ts'
import type {Place} from './types.ts'

export function arrivalSpawn(player:Player,jump:(place:Place)=>void,search:()=>void,map:()=>void,
  prefetch?: (x:number,z:number)=>Promise<unknown>|undefined){
  let picker:ReturnType<typeof spawnPicker>
  function mount(root:HTMLElement){
    const home=savedHome()
    const initial=savedSpawnChoice()??(home?{kind:'home' as const}:{kind:'default' as const})
    picker=spawnPicker(root,{places:player.world.city.places,initial,hasHome:!!home,search,map})
    const status=document.createElement('div')
    status.setAttribute('role','status')
    root.append(status)
    const sheet=root.closest('dialog')!
    const go=sheet.querySelector<HTMLButtonElement>('.next')!
    return (complete:()=>void)=>{
      if(go.disabled)return
      const choice=picker.choice,asHome=picker.saveAsHome
      // Untouched starts keep the current car pose, random roll and pointer gesture.
      if(choice===initial&&!asHome){complete();return}
      const target=spawnDestination(player.world,choice.kind==='home'?undefined:choice,savedHome())
      function fail(message:string){
        go.disabled=false
        root.inert=false
        status.textContent=message
        status.scrollIntoView({block:'nearest'})
      }
      if(!target){fail(tr('Немає вільного місця поруч'));return}
      const {place,drive}=target
      function arrive(){
        // Escape or the close button can dismiss the sheet during district loading.
        if(!sheet.open||!root.isConnected)return
        try{
          if(asHome&&choice.kind==='point')saveHome(pointPin(choice.p))
          saveSpawnChoice(choice.kind==='home'||asHome?null:choice)
        }catch{fail(tr('Не вдалося зберегти зміни.'));return}
        jump(place)
        if(drive)player.toggle('opening')
        complete()
      }
      function failed(){if(sheet.open&&root.isConnected)fail(tr('Не вдалося завантажити місце'))}
      let ready
      try{ready=prefetch?.(...place.p)}catch{failed();return}
      if(!ready){arrive();return}
      go.disabled=true
      root.inert=true
      status.textContent=tr('Завантаження…')
      void ready.then(arrive,failed)
    }
  }
  return {mount,point:(...args:Parameters<typeof picker.point>)=>picker.point(...args)}
}

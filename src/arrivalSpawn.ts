import {tr} from './i18n.ts'
import {savedHome,saveHome} from './homeSave.ts'
import {savedSpawnChoice,saveSpawnChoice} from './spawnChoice.ts'
import {pointPin,spawnDestination} from './spawnDestination.ts'
import {spawnPicker} from './spawnPicker.ts'
import type {Player} from './motion.ts'
import type {Place,Point} from './types.ts'

export function arrivalSpawn(player:Player,jump:(place:Place)=>void,search:()=>HTMLDialogElement,map:()=>HTMLDialogElement,
  prefetch?: (x:number,z:number)=>Promise<unknown>|undefined){
  type Picker=ReturnType<typeof spawnPicker>
  let pending:Picker|undefined
  function create(root:HTMLElement,saveForNextStart?:Parameters<typeof spawnPicker>[1]['saveForNextStart']){
    // Profile can open over onboarding. Return the point only to the picker
    // that launched the nested dialog, and forget it on cancellation.
    function pick(open:()=>HTMLDialogElement){
      const dialog=open()
      if(!dialog.open)return
      pending=picker
      dialog.addEventListener('close',()=>{if(pending===picker)pending=undefined},{once:true})
    }
    const home=savedHome()
    const initial=savedSpawnChoice()??(home?{kind:'home' as const}:{kind:'default' as const})
    const picker=spawnPicker(root,{places:player.world.city.places,initial,hasHome:!!home,
      search:()=>pick(search),map:()=>pick(map),saveForNextStart})
    const status=document.createElement('div')
    status.setAttribute('role','status')
    root.append(status)
    return {picker,initial,status}
  }
  function profile(root:HTMLElement){
    const {status}=create(root,choice=>{
      if(choice.kind==='point'&&!spawnDestination(player.world,choice)){
        status.textContent=tr('Немає вільного місця поруч')
        return false
      }
      try{
        saveSpawnChoice(choice.kind==='home'?null:choice)
        status.textContent=tr('Місце старту збережено.')
        return true
      }catch{
        status.textContent=tr('Не вдалося зберегти зміни.')
        return false
      }
    })
  }
  function mount(root:HTMLElement){
    const {picker,initial,status}=create(root)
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
  return {mount,profile,point(p:Point,label:string){
    if(!pending)return false
    const picker=pending
    pending=undefined
    picker.point(p,label)
    return true
  }}
}

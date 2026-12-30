import {icon} from './controlIcons.ts'
import {garagePhotos} from './garagePhotos.ts'
import {tr} from './i18n.ts'
import {nameField,nickname} from './playerProfile.ts'
import {playerStore} from './playerSave.ts'
import {transports} from './transport.ts'

export type ArrivalSetupProfile={
  readonly nick:string
  readonly car:number
  readonly accountsEnabled:boolean
  readonly signedIn:boolean
  setNick:(nick:string)=>void
  selectCar:(model:number)=>void
  openAccount:()=>void
}

// Shown once the opening zoom lands on the car: pick a car (swapped live on the
// street), set a display name, and optionally sign in to sync progress.
export function arrivalSetup(models:string[],profile:ArrivalSetupProfile,done:()=>void){
  const dialog=document.createElement('dialog')
  dialog.id='arrivalSetup'
  dialog.setAttribute('aria-labelledby','arrivalTitle')
  document.getElementById('ui')!.append(dialog)

  let selected=profile.car
  let input:HTMLInputElement|undefined
  let open=false

  function commitNick(){
    if(!input)return
    const nick=input.value=nickname(input.value)
    if(nick!==profile.nick){
      try{playerStore.setItem('zp-nick',nick)}catch{/* session only */}
      profile.setNick(nick)
    }
  }

  function complete(){
    if(!open)return
    open=false
    commitNick()
    done()
  }

  function finish(){
    commitNick()
    dialog.close()
    // Run synchronously inside the click gesture so pointer lock keeps user activation.
    complete()
  }

  dialog.addEventListener('close',complete)

  dialog.onkeydown=e=>{
    if(e.key==='Escape')return
    e.stopPropagation()
  }

  function begin(){
    open=true
    selected=profile.car
    const cars=transports(models).filter((t):t is typeof t & {model:number}=>t.model!==undefined)
    const accountBlock=profile.accountsEnabled
      ?profile.signedIn
        ?`<div class="accountRow" data-signed-in="true"><span>${tr('Прогрес зберігається')}</span><button type="button" data-login-progress>${tr('Обліковий запис')}</button></div>`
        :`<div class="accountRow"><button type="button" data-login-progress>${tr('Увійти, щоб зберегти прогрес')}</button></div>`
      :''
    dialog.innerHTML=`
      <header>
        <h2 id="arrivalTitle">${tr('Оберіть авто')}</h2>
        <button type="button" class="close" aria-label="${tr('Закрити')}">${icon('close')}</button>
      </header>
      <div class="scroll">
        <div class="garage" role="group" aria-label="${tr('Авто')}"></div>
        <label class="nickField">${tr('Нік у грі')}<input class="nick" maxlength="20" placeholder="${tr('Гість')}" autocomplete="off"></label>
        ${accountBlock}
      </div>
      <footer>
        <button type="button" class="next">${tr('Поїхали')}</button>
      </footer>`

    dialog.querySelector<HTMLButtonElement>('header .close')!.onclick=finish
    const go=dialog.querySelector<HTMLButtonElement>('.next')!
    go.onclick=finish
    go.autofocus=true

    input=dialog.querySelector<HTMLInputElement>('input.nick')!
    nameField(input,profile.nick,profile.setNick)

    const accountBtn=dialog.querySelector<HTMLButtonElement>('[data-login-progress]')
    if(accountBtn){
      accountBtn.onclick=()=>{
        commitNick()
        profile.openAccount()
      }
    }

    const list=dialog.querySelector('.garage')!
    for(const t of cars){
      const b=document.createElement('button')
      b.type='button'
      b.dataset.model=String(t.model)
      b.innerHTML='<img alt=""><b></b>'
      b.querySelector('img')!.src=garagePhotos[t.model]
      b.querySelector('b')!.textContent=t.name
      b.setAttribute('aria-pressed',String(t.model===selected))
      b.onclick=()=>{
        selected=t.model
        for(const other of list.children)other.setAttribute('aria-pressed',String(other===b))
        profile.selectCar(t.model)
      }
      list.append(b)
    }
  }

  return {dialog,begin}
}

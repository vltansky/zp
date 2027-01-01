import {signInTerms} from './playerTerms.ts'
import {prepareHostedSignIn,loginOffer,rememberProvider,wixSocialUrl} from './accountEntry.ts'
import {icon} from './controlIcons.ts'
import {garagePhotos} from './garagePhotos.ts'
import {tr} from './i18n.ts'
import {commitName,nameField} from './playerProfile.ts'
import {transports} from './transport.ts'
import {locked,watchVip,vipNote} from './vipCars.ts'

export type ArrivalSetupProfile={
  readonly nick:string
  readonly car:number
  readonly accountsEnabled:boolean
  readonly hostedAccounts:boolean
  readonly signedIn:boolean
  setNick:(nick:string,refused?:boolean)=>void
  selectCar:(model:number)=>void
  openAccount:()=>void
  spawn:(root:HTMLElement)=>(complete:()=>void)=>void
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
  const lock=()=>{
    for(const b of dialog.querySelectorAll<HTMLButtonElement>('[data-model]')){
      const shut=locked(Number(b.dataset.model))
      b.ariaDisabled=String(shut)
      b.title=shut?vipNote():''
    }
  }
  watchVip(lock)

  function commitNick(){
    if(!input)return
    const {nick,refused}=commitName(input)
    if(refused||nick!==profile.nick)profile.setNick(nick,refused)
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

  // A queued close event may arrive after the next sheet has opened.
  // Completing that new session here would leave the player paused.
  dialog.addEventListener('close',()=>{if(!dialog.open)complete()})

  dialog.onkeydown=e=>{
    if(e.key==='Escape')return
    e.stopPropagation()
  }

  function begin(){
    open=true
    selected=profile.car
    const cars=transports(models).filter((t):t is typeof t & {model:number}=>t.model!==undefined)
    const active=cars.find(c=>c.model===selected)??cars[0]
    const accountBlock=profile.accountsEnabled
      ?profile.signedIn
        ?`<div class="accountRow" data-signed-in="true"><span>${tr('Прогрес зберігається')}</span><button type="button" data-login-progress>${tr('Обліковий запис')}</button></div>`
        :profile.hostedAccounts
          ?`<div class="accountBox">
              <div class="accountLabel">${tr('Увійти, щоб зберегти прогрес')}</div>
              <div class="socialRow">
                <a data-social-login="google" href="${wixSocialUrl('google').replaceAll('&','&amp;')}">Google</a>
                <a data-social-login="facebook" href="${wixSocialUrl('facebook').replaceAll('&','&amp;')}">Facebook</a>
              </div>
              <small class="nickTerms">${signInTerms()}</small>
              <button type="button" class="accountOther" data-login-progress>${tr('Інші способи входу')}</button>
            </div>`
          :`<div class="accountRow"><button type="button" data-login-progress>${tr('Увійти, щоб зберегти прогрес')}</button></div>`
      :''
    dialog.innerHTML=`
      <div class="sheet">
        <header>
          <div class="heading">
            <h2 id="arrivalTitle">${tr('Оберіть авто')}</h2>
            <p class="carSpec" data-car-spec></p>
          </div>
          <button type="button" class="close" aria-label="${tr('Закрити')}">${icon('close')}</button>
        </header>
        <div class="scroll">
          <div class="garage" role="group" aria-label="${tr('Авто')}"></div>
          <label class="nickField">${tr('Нік у грі')}<input class="nick" maxlength="20" placeholder="${tr('Гість')}" autocomplete="off"></label>
          <div data-start></div>
          ${accountBlock}
        </div>
        <footer>
          <button type="button" class="next">${tr('Поїхали')}</button>
        </footer>
      </div>`

    const spec=dialog.querySelector<HTMLElement>('[data-car-spec]')!
    const showSpec=(car:typeof active)=>{spec.textContent=car?`${car.name} · ${car.note}`:''}
    showSpec(active)

    dialog.querySelector<HTMLButtonElement>('header .close')!.onclick=finish
    const go=dialog.querySelector<HTMLButtonElement>('.next')!
    const depart=profile.spawn(dialog.querySelector<HTMLElement>('[data-start]')!)
    go.onclick=()=>depart(finish)
    go.autofocus=true

    input=dialog.querySelector<HTMLInputElement>('input.nick')!
    nameField(input,profile.nick,profile.setNick)
    // Enter in the nickname field starts the ride directly after committing the name.
    input.onkeydown=e=>{
      if(e.key==='Escape')return
      e.stopPropagation()
      if(e.key==='Enter'&&!e.isComposing){
        e.preventDefault()
        depart(finish)
      }
    }

    if(dialog.querySelector('[data-social-login]'))loginOffer('arrival')
    for(const link of dialog.querySelectorAll<HTMLAnchorElement>('[data-social-login]')){
      link.onclick=()=>{
        commitNick()
        prepareHostedSignIn('connect',link.dataset.socialLogin??'')
        rememberProvider(link.dataset.socialLogin)
      }
    }
    const accountBtn=dialog.querySelector<HTMLButtonElement>('[data-login-progress]')
    if(accountBtn){
      accountBtn.onclick=()=>{
        commitNick()
        profile.openAccount()
      }
    }

    const list=dialog.querySelector<HTMLElement>('.garage')!
    const buttons:HTMLButtonElement[]=[]
    const choose=(index:number,focusButton=false)=>{
      const t=cars[index]
      if(!t)return
      if(locked(t.model)){
        spec.textContent=`${t.name} · ${vipNote()}`
        if(focusButton)buttons[index].focus()
        return
      }
      selected=t.model
      buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)))
      showSpec(t)
      profile.selectCar(t.model)
      if(focusButton)buttons[index].focus()
    }
    cars.forEach((t,i)=>{
      const b=document.createElement('button')
      b.type='button'
      b.dataset.model=String(t.model)
      b.innerHTML='<img alt=""><b></b>'
      b.querySelector('img')!.src=garagePhotos[t.model]
      b.querySelector('b')!.textContent=t.name
      b.setAttribute('aria-pressed',String(t.model===selected))
      b.onclick=()=>choose(i)
      buttons.push(b)
      list.append(b)
    })
    lock()
    list.onkeydown=e=>{
      const current=buttons.indexOf(document.activeElement as HTMLButtonElement)
      if(current<0)return
      const cols=Math.max(1,getComputedStyle(list).gridTemplateColumns.split(' ').filter(Boolean).length)
      let next=-1
      if(e.key==='ArrowRight')next=(current+1)%buttons.length
      else if(e.key==='ArrowLeft')next=(current-1+buttons.length)%buttons.length
      else if(e.key==='ArrowDown')next=Math.min(buttons.length-1,current+cols)
      else if(e.key==='ArrowUp')next=Math.max(0,current-cols)
      else if(e.key==='Home')next=0
      else if(e.key==='End')next=buttons.length-1
      if(next<0)return
      e.preventDefault()
      choose(next,true)
    }
  }

  return {dialog,begin}
}

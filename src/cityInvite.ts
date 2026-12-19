import {invitation,invitePage,newInvite} from './citySignals.ts'

// Consume only invitation fragments before the menu and gallery read the location.
// Keep the private key out of storage, referrers and any copied gallery links.
const page=new URL(location.href)
const incoming=invitation(page)
export const invited=!!incoming
if(incoming)history.replaceState(history.state,'',page.pathname+page.search)
export const canInvite=invitePage(page)&&(!page.hash||!!incoming)&&typeof RTCPeerConnection!=='undefined'&&
  !!crypto.subtle&&typeof AbortSignal.any==='function'

export function invitePanel(start:(code:string,join:boolean,share:()=>void,play:()=>void,failed:()=>void)=>()=>void){
  const button=document.querySelector<HTMLButtonElement>('#inviteCity')
  if(!button)return
  const dialog=document.createElement('dialog')
  dialog.id='friendCity'
  dialog.setAttribute('aria-labelledby','friendTitle')
  dialog.innerHTML='<h2 id="friendTitle">Грати вдвох</h2><p>Пряме з’єднання відкриває вашу IP-адресу іншому гравцеві. Грайте з тими, кому довіряєте.</p><output aria-live="polite"></output><input readonly aria-label="Запрошення" hidden><button id="friendAction"></button><button id="friendBack">Назад</button>'
  document.body.append(dialog)
  const action=dialog.querySelector('button')!,link=dialog.querySelector('input')!,status=dialog.querySelector('output')!
  let cancel:(()=>void)|undefined
  dialog.onkeydown=e=>e.stopPropagation()
  dialog.querySelector<HTMLButtonElement>('#friendBack')!.onclick=()=>dialog.close()
  function abandon(){cancel?.();cancel=undefined;link.value=''}
  dialog.onclose=abandon
  window.addEventListener('pagehide',()=>{abandon();dialog.close()})
  function open(){
    dialog.showModal()
    status.value=incoming?'Вас запросили до міста.':'Посилання діятиме 5 хвилин для одного друга.'
    link.hidden=true
    action.hidden=false
    action.textContent=incoming?'Приєднатися':'Створити запрошення'
    action.focus()
    action.onclick=()=>{
      const code=incoming??newInvite()
      status.value='З’єднання…'
      action.hidden=true
      function share(){
        link.value=location.origin+'/zp/#join='+code
        link.hidden=action.hidden=false
        status.value='Чекаємо на друга. Надішліть йому це посилання.'
        action.textContent='Копіювати посилання'
        action.onclick=async()=>{
          try{await navigator.clipboard.writeText(link.value);action.textContent='Скопійовано'}
          catch{link.select();status.value='Скопіюйте виділене посилання.'}
        }
      }
      function failed(){
        link.value=''
        link.hidden=action.hidden=true
        status.value='Не вдалося з’єднатися. Перевірте мережу та створіть нове запрошення.'
      }
      function play(){
        cancel=undefined
        dialog.close()
        document.getElementById('playCity')!.click()
      }
      try{cancel=start(code,!!incoming,share,play,failed)}catch{failed()}
    }
  }
  button.onclick=open
  if(incoming)open()
}

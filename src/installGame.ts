import {androidDownload} from './androidApp.ts'
import {insideShell} from './appShell.ts'
import {desktopSystem} from './desktopDownload.ts'
import {icon} from './controlIcons.ts'
import {tr} from './i18n.ts'
import {installed,pending,requestInstall,watchInstall} from './installPrompt.ts'

export function installGame(panel:HTMLElement,pause:(active:boolean)=>void=()=>{}){
  if(location.protocol==='file:'||window.top!==window||!window.isSecureContext)return
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  const desktop=!ios&&!/Android/i.test(navigator.userAgent)
  const standalone=matchMedia('(display-mode: standalone)')
  if(insideShell()||standalone.matches||(navigator as Navigator&{standalone?:boolean}).standalone)return

  // One way to install: Windows and Mac get the app itself, see desktopDownload.ts.
  if(desktopSystem())return
  // Unsupported desktop browsers never get a dead button or mobile instructions.
  if(desktop&&!pending){
    watchInstall(()=>{if(pending)installGame(panel,pause)})
    return
  }
  const label=desktop?tr('Встановити гру'):tr('Додати гру на головний екран')
  const steps=desktop?[]:ios?[
    tr('У Safari натисніть «Поширити». Якщо кнопки немає, відкрийте меню «…».'),
    tr('Виберіть «На Початковий екран». Якщо пункту немає, натисніть «Редагувати дії».'),
    tr('Увімкніть «Відкрити як вебпрограму», якщо є така опція, і натисніть «Додати».')
  ]:[
    tr('Відкрийте гру в Chrome і натисніть «⋮».'),
    tr('Виберіть «Додати на головний екран» або «Встановити й створити ярлик».'),
    tr('Натисніть «Встановити» й підтвердьте вибір.')
  ]
  panel.innerHTML=`<summary>${label}</summary>
    <p>${tr('Запускайте гру з іконки без панелі браузера. Для гри потрібен інтернет.')}</p>
    <button type="button">${tr('Встановити гру')}</button>
    <ol>${steps.map(step=>'<li>'+step+'</li>').join('')}</ol>`
  const button=panel.querySelector('button')!,list=panel.querySelector('ol')!
  const menu=document.getElementById('installMenu')
  const sheet=document.createElement('dialog')
  sheet.id='installSheet'
  if(desktop)sheet.className='desktopInstall'
  sheet.setAttribute('aria-labelledby','installTitle')
  sheet.innerHTML=`<header><img width="52" height="52" alt="" src="/zp/zp-192.png">${tr('Запоріжжя')}
    <button aria-label="${tr('Закрити')}">${icon('close')}</button></header>
    <h2 id="installTitle"></h2>
    <div class="installBenefits">
      <p>${icon('full')}${tr('Без панелей браузера видно більше міста.')}</p>
      <p>${icon('homeScreen')}${desktop?tr('Відкривайте гру в окремому вікні зі списку програм.'):tr('Запускайте гру одним дотиком із головного екрана.')}</p>
      <button id="installNow">${icon('install')}${tr('Встановити гру')}</button>
      ${androidDownload()}
    </div>
    <div class="installHelp" hidden><ol>${list.innerHTML}</ol></div>
    <button id="installLater"></button>`
  document.body.append(sheet)
  const title=sheet.querySelector('h2')!,benefits=sheet.querySelector<HTMLElement>('.installBenefits')!
  const help=sheet.querySelector<HTMLElement>('.installHelp')!,now=sheet.querySelector<HTMLButtonElement>('#installNow')!
  const later=sheet.querySelector<HTMLButtonElement>('#installLater')!
  const instructions=(show:boolean)=>{
    benefits.hidden=show
    help.hidden=!show
    title.textContent=show?label:tr('Більше місця для гри')
    later.textContent=show?tr('Закрити'):tr('Можливо, пізніше')
    sheet.scrollTop=0
  }
  const refresh=()=>{
    panel.hidden=installed||standalone.matches||desktop&&!pending
    if(menu)menu.hidden=panel.hidden
    if(panel.hidden&&sheet.open)sheet.close()
    button.hidden=!pending
    list.hidden=!!pending
  }
  standalone.addEventListener('change',refresh)
  const seenKey='zp-install-shown'
  let seen=false,metres=0
  try{seen=localStorage.getItem(seenKey)==='1'}catch{}
  const remember=()=>{
    seen=true
    try{localStorage.setItem(seenKey,'1')}catch{}
  }
  const show=()=>{
    if(panel.hidden||sheet.open)return
    remember()
    instructions(false)
    pause(true)
    sheet.showModal()
  }
  if(menu)menu.onclick=show
  panel.ontoggle=()=>{if(panel.hasAttribute('open'))remember()}
  sheet.onclose=()=>{if(!sheet.open)pause(false)}
  sheet.querySelector('header button')!.addEventListener('click',()=>sheet.close())
  later.onclick=()=>sheet.close()
  sheet.onclick=e=>{if(e.target===sheet&&e.clientY<sheet.getBoundingClientRect().top)sheet.close()}
  sheet.onkeydown=e=>e.stopPropagation()
  const install=async()=>{
    if(!pending){instructions(true);later.focus({preventScroll:true});return}
    now.disabled=button.disabled=true
    try{
      await requestInstall()
      panel.removeAttribute('open')
      sheet.close()
    }catch{
      if(sheet.open){instructions(true);later.focus({preventScroll:true})}
    }finally{
      now.disabled=button.disabled=false
      refresh()
    }
  }
  now.onclick=button.onclick=install
  watchInstall(refresh)
  if(desktop)return
  return {
    moved(distance:number){
      // Ignore jumps and respawns. A tap on the accelerator alone isn't a drive.
      if(!seen&&distance<15)metres+=distance
    },
    finish(){
      if(seen||metres<25||document.hidden||document.body.classList.contains('gaming'))return
      if(!document.querySelector('dialog[open]:not(#settings),#cityChat.writing,#loading'))show()
    }
  }
}

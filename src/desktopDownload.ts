import {insideShell} from './appShell.ts'
import {icon} from './controlIcons.ts'
import {exitButton} from './exitApp.ts'
import {tr} from './i18n.ts'
import {telemetry} from './telemetry.ts'

// The installers are files of a GitHub release: too large for public/, where the APK lives.
// Releases up to 1.3.0 are called Zaporizhzhia, later ones MistoUA: change both together.
export const desktopVersion='1.3.0'
export const desktopFile='Zaporizhzhia'
type System='windows'|'mac'
const systems:Record<System,{name:string;size:number;file:string}>={
  windows:{name:'Windows',size:113,file:'win.exe'},
  mac:{name:'Mac',size:240,file:'mac.dmg'}
}
export const installer=(id:System)=>`https://github.com/vltansky/zp/releases/download/apps-${desktopVersion}/${desktopFile}-${desktopVersion}-${systems[id].file}`

/** The computer the app exists for. Phones, tablets, Linux and the apps themselves get nothing. */
export function desktopSystem():System|undefined{
  const {userAgent,maxTouchPoints}=navigator
  if(insideShell()||matchMedia('(display-mode: standalone)').matches)return
  if(/Windows NT/.test(userAgent))return 'windows'
  // An iPad calls itself a Mac.
  if(/Macintosh/.test(userAgent)&&!(maxTouchPoints>1))return 'mac'
}

/** «Встановити гру» in the start lobby or the pause menu. */
export function offerDesktop(parent:Element|null,from:'lobby'|'menu'){
  const own=desktopSystem()
  if(!parent||!own)return
  const open=document.createElement('button')
  open.type='button'
  open.className='getDesktop'+(from==='lobby'?' account':'')
  open.setAttribute('aria-haspopup','dialog')
  open.innerHTML=icon('install')+`<span>${tr('Встановити гру')}</span>`
  open.onclick=()=>{telemetry?.used('download',from);openCard(own)}
  parent.append(open)
}

/** The pause menu offers the app in a browser and the way out in the app. */
export function appMenu(parent:Element|null){
  offerDesktop(parent,'menu')
  exitButton(parent,'menu')
}

function openCard(own:System){
  const sheet=document.createElement('dialog'),other:System=own==='mac'?'windows':'mac'
  sheet.id='desktopSheet'
  sheet.setAttribute('aria-labelledby','desktopTitle')
  sheet.innerHTML=`<header><img width="52" height="52" alt="" src="/zp/zp-192.png"><h2 id="desktopTitle">Misto UA ${tr('на комп’ютері')}</h2>
    <button type="button" aria-label="${tr('Закрити')}">${icon('close')}</button></header>
    <ul><li>${icon('full')}${tr('Одразу на весь екран, без вкладок і панелей браузера.')}</li>
    <li>${icon('homeScreen')}${tr('Запуск з іконки, як звичайна гра.')}</li>
    <li>${icon('swap')}${tr('Той самий обліковий запис і прогрес. Оновлення приходять самі.')}</li></ul>
    <a class="main" autofocus href="${installer(own)}" data-desktop="${own}">${icon('install')}${tr('Завантажити для')} ${systems[own].name}<small>${systems[own].size} ${tr('МБ')}</small></a>
    ${own==='windows'?`<p>${tr('Windows може показати попередження. Натисніть «Докладніше» і дозвольте запуск.')}</p>`:''}
    <a class="other" href="${installer(other)}" data-desktop="${other}">${tr('Завантажити для')} ${systems[other].name} · ${systems[other].size} ${tr('МБ')}</a>`
  sheet.querySelector('button')!.onclick=()=>sheet.close()
  for(const link of sheet.querySelectorAll('a'))link.onclick=()=>telemetry?.used('download',link.dataset.desktop)
  sheet.onclick=e=>{if(e.target===sheet)sheet.close()}
  sheet.onkeydown=e=>e.stopPropagation()
  sheet.onclose=()=>sheet.remove()
  document.body.append(sheet)
  sheet.showModal()
}

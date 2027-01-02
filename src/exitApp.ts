import {insideDesktopApp} from './appShell.ts'
import {icon} from './controlIcons.ts'
import {tr} from './i18n.ts'
import {telemetry} from './telemetry.ts'

// The Windows and Mac app fills the screen, so there is no window corner to close it with.
// Closing it drops whatever the page sends as it goes, so the page takes its leave first: the
// statistics, the progress and the place of this visit hear of it as on closing a tab.
/** What has to end before the app closes, such as a video in progress. */
export const beforeExit:(()=>Promise<unknown>)[]=[]
async function exit(from:'lobby'|'menu'){
  telemetry?.used('exit',from)
  if(beforeExit.length)await Promise.allSettled(beforeExit.map(end=>end()))
  window.dispatchEvent(new Event('pagehide'))
  setTimeout(()=>window.close(),400)
}

/** «Вийти з гри» in the start lobby or the pause menu of the app. Nothing in a browser. */
export function exitButton(parent:Element|null,from:'lobby'|'menu'){
  if(!parent||!insideDesktopApp())return
  const button=document.createElement('button')
  button.type='button'
  button.className='exitApp'+(from==='lobby'?' account':'')
  button.innerHTML=(from==='menu'?icon('close'):'')+`<span>${tr('Вийти з гри')}</span>`
  button.onclick=()=>void exit(from)
  parent.append(button)
}

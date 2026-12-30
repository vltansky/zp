import {platform} from './fullscreen.ts'
import {tr} from './i18n.ts'
import {keepSpot,type Spot} from './season.ts'

// A release replaces every hashed file on the site. A page opened before it
// keeps running, but districts it has not visited yet answer 404 for good:
// from the air one side of the city stayed bare green (#240). The pieces of
// two maps cannot be mixed, so offer the new page on the same spot.
const script=/assets\/index-[\w-]+\.js/
/** Whether the page on the site starts another script than this one. */
export function replaced(html:string,running:string|undefined){
  const own=running&&script.exec(running)?.[0],now=script.exec(html)?.[0]
  return !!own&&!!now&&own!==now
}

let asking=false,later=0
// A release takes a while to reach every edge of the site, and a file can be
// missing for another reason. Say nothing until the new page is really there.
async function look(spot:()=>Spot){
  if(asking||document.getElementById('release')||performance.now()<later)return
  asking=true
  later=performance.now()+30000
  try{
    const running=document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src
    if(!running)return
    const page=await fetch(new URL('../index.html',running),{cache:'no-store'})
    if(page.ok&&replaced(await page.text(),running))offer(spot)
  }catch{/* No connection: the next missing file asks again. */}
  finally{asking=false}
}

function offer(spot:()=>Spot){
  const note=document.createElement('div')
  note.id='release';note.setAttribute('role','status')
  note.textContent=tr('Доступне оновлення гри.')
  const reload=document.createElement('button')
  const os=platform(navigator,document.body.classList.contains('touchUi'))
  const hint=os==='touch'?'':os==='mac'?' (⌘R)':' (Ctrl+R)'
  reload.textContent=tr('Оновити сторінку')+hint
  reload.onclick=()=>{
    keepSpot(spot())
    // The new page opens at once, without the starting gesture.
    try{sessionStorage.setItem('zp-retry','1')}catch{/* It asks for a gesture. */}
    if(location.hash)history.replaceState(null,'',location.pathname+location.search)
    location.reload()
  }
  // Use the same return spot for keyboard refresh during pointer lock.
  const refresh=(e:KeyboardEvent)=>{
    if(e.altKey||e.shiftKey||e.repeat||e.defaultPrevented)return
    if(e.code!=='F5'&&!(e.code==='KeyR'&&(e.ctrlKey||e.metaKey)))return
    e.preventDefault()
    reload.click()
  }
  addEventListener('keydown',refresh)
  // Missing files can keep asking. Give the player ten quiet minutes.
  later=performance.now()+600000
  setTimeout(()=>{
    removeEventListener('keydown',refresh)
    note.remove()
  },5000)
  note.append(reload)
  document.getElementById('ui')!.append(note)
}

export function watchReleases(spot:()=>Spot){
  const ask=()=>void look(spot)
  // districtPacks.ts sends this when a district file is gone.
  addEventListener('zp-missing',ask)
  // The same happens to a part of the game that loads on demand.
  addEventListener('vite:preloadError',ask)
}

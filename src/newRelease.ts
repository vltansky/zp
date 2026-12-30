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
  note.textContent=tr('Гра оновилася. Нові райони з’являться після перезавантаження. ')
  const reload=document.createElement('button')
  reload.textContent=tr('Оновити тут')
  reload.onclick=()=>{
    keepSpot(spot())
    // The new page opens at once, without the starting gesture.
    try{sessionStorage.setItem('zp-retry','1')}catch{/* It asks for a gesture. */}
    if(location.hash)history.replaceState(null,'',location.pathname+location.search)
    location.reload()
  }
  const close=document.createElement('button')
  close.textContent=tr('Пізніше')
  // The missing districts ask again, so give the player ten quiet minutes.
  close.onclick=()=>{later=performance.now()+600000;note.remove()}
  note.append(reload,close)
  document.getElementById('ui')!.append(note)
}

export function watchReleases(spot:()=>Spot){
  const ask=()=>void look(spot)
  // districtPacks.ts sends this when a district file is gone.
  addEventListener('zp-missing',ask)
  // The same happens to a part of the game that loads on demand.
  addEventListener('vite:preloadError',ask)
}

// A browser can open a page it kept from an earlier visit: a tab restored from
// the phone's tab list or history, or a copy saved by the browser. That page
// asks for files of a release the site replaced long ago. Before the city
// loads, compare this page with the published one and open the published one.
// Kept apart from newRelease.ts, whose notice and fullscreen hint are not
// needed before the city loads.
import {mayReload,reopen} from './autoReload.ts'

const script=/assets\/index-[\w-]+\.js/
// Browsers without import maps run a copy of the code from a folder of its own (stableChunks.mjs).
const old=/old-[\w-]+\//

/** Whether the page on the site starts another script than this one. */
function replaced(html:string,running:string){
  const own=script.exec(running.replace(old,''))?.[0],now=script.exec(html)?.[0]
  return !!own&&!!now&&own!==now
}

export async function leaveReplacedPage(){
  if(!/^https?:$/.test(location.protocol)||location.search.includes('qa'))return false
  const running=document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src
  if(!running||!script.test(running.replace(old,'')))return false
  try{
    const url=new URL('../index.html',running.replace(old,''))
    url.searchParams.set('fresh',String(Date.now()))
    const page=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(4000)})
    if(!page.ok||!replaced(await page.text(),running))return false
  }catch{return false}
  // Reload once in ten minutes, shared with the reload after a missing entry.
  if(!mayReload())return false
  try{sessionStorage.setItem('zp-retry','1')}catch{/* The new page asks for a gesture. */}
  // A plain reload can reuse the kept page. A new address asks the site again.
  reopen()
  // The old page must not start loading its own files meanwhile.
  await new Promise(()=>{})
  return true
}

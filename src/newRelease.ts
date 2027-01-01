import {mayReload} from './autoReload.ts'
import {otherNewsCardVisible,releaseDialog,type ReleaseEntry,type ReleaseState,type ReleaseUi} from './releaseDialog.ts'
import {keepSpot,type Spot} from './season.ts'
import {telemetry} from './telemetry.ts'

declare const __ZP_RELEASE_CHANGES__:readonly string[]|undefined

// A release replaces every hashed file on the site. Active tabs keep working
// inside retainRelease.mjs's 6 h window, so routine deploys stay non-intrusive:
// silent reload on long tab return, a batched notification card with a changelog
// dialog during play, and an urgent prompt only on real 404 / protocol mismatch.
const script=/assets\/index-[\w-]+\.js/

const pollMs=5*60_000
const returnCheckMs=2*60_000
export const silentReloadMs=20*60_000
export const noticeCooldownMs=15*60_000
const urgentThrottleMs=30_000
const urgentQuietMs=10*60_000

/** Extracts the hashed main bundle path from an index.html response. */
export function releaseScript(html:string){
  return script.exec(html)?.[0]
}

/** Whether the page on the site starts another script than this one. */
export function replaced(html:string,running:string|undefined){
  const own=running&&script.exec(running)?.[0],now=releaseScript(html)
  return !!own&&!!now&&own!==now
}

/** Entries added to the live changelog since this tab's build. */
export function newEntries(recent:readonly ReleaseEntry[],knownPrefixes:ReadonlySet<string>){
  if(!knownPrefixes.size)return []
  return recent.filter(entry=>typeof entry.id==='string'&&!knownPrefixes.has(entry.id.slice(0,8)))
}

/** Returning after a long background pause can refresh in place without interrupting play. */
export function shouldSilentReload(hiddenMs:number,hasDialog:boolean,urgent:boolean){
  return !urgent&&!hasDialog&&hiddenMs>=silentReloadMs
}

/** Frequent deploys batch into at most one HUD notice per cooldown, and skip purely technical builds. */
export function shouldNotifyRoutine(diffCount:number,now:number,lastNoticeAt:number,cooldown=noticeCooldownMs){
  return diffCount>0&&(lastNoticeAt<0||now-lastNoticeAt>=cooldown)
}

function validEntry(value:unknown):value is ReleaseEntry{
  if(!value||typeof value!=='object')return false
  const e=value as Record<string,unknown>
  return typeof e.id==='string'&&typeof e.date==='string'&&typeof e.text==='string'&&(e.photo===undefined||typeof e.photo==='string')
}

async function fetchRecent(running:string){
  try{
    const url=new URL('../changelog/recent.json',running)
    url.searchParams.set('fresh',String(Date.now()))
    const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(4000)})
    if(!res.ok)return []
    const data:unknown=await res.json()
    return Array.isArray(data)?data.filter(validEntry):[]
  }catch{return []}
}

export function watchReleases(spot:()=>Spot,ui?:ReleaseUi){
  const dialog=releaseDialog(spot,ui)
  if(!dialog)return
  const view=dialog
  const known=new Set<string>(typeof __ZP_RELEASE_CHANGES__!=='undefined'?__ZP_RELEASE_CHANGES__:[])
  const proactive=/^https?:$/.test(location.protocol)&&!location.search.includes('qa')

  let asking=false
  let nextUrgentAt=0
  let lastNoticeAt=-1
  let urgentShownFor=''
  let state:ReleaseState={urgent:false,entries:[],fallback:[]}
  let hiddenAt=document.hidden?Date.now():0

  async function look(mode:'urgent'|'poll'|'return',hiddenMs=0){
    const now=performance.now()
    if(asking)return
    if(mode==='urgent'&&now<nextUrgentAt)return
    const running=document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src
    if(!running||!script.test(running))return
    asking=true
    if(mode==='urgent')nextUrgentAt=now+urgentThrottleMs
    try{
      const url=new URL('../index.html',running)
      url.searchParams.set('fresh',String(Date.now()))
      const page=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(4000)})
      if(!page.ok)return
      const html=await page.text()
      if(!replaced(html,running))return
      const nextScript=releaseScript(html)??''

      // Tier 1: player came back after a long break — refresh seamlessly at the exact same spot.
      if(mode==='return'&&shouldSilentReload(hiddenMs,!!document.querySelector('dialog[open]'),state.urgent)&&mayReload()){
        telemetry?.used('release','silent')
        keepSpot(spot())
        try{sessionStorage.setItem('zp-retry','1')}catch{/* The next page asks for a gesture. */}
        if(location.hash)history.replaceState(null,'',location.pathname+location.search)
        location.reload()
        return
      }

      const recent=await fetchRecent(running)
      const diff=newEntries(recent,known)
      const fallback=recent.slice(0,5)
      state={urgent:mode==='urgent'||state.urgent,entries:diff,fallback}
      view.setAvailable(state)

      // Tier 3: missing district/chunk or multiplayer protocol mismatch.
      if(mode==='urgent'){
        if(urgentShownFor!==nextScript){
          urgentShownFor=nextScript
          nextUrgentAt=performance.now()+urgentQuietMs
          view.showNotice(state)
        }
        return
      }

      // Tier 2: routine deploy with player-visible changes, batched by cooldown and never stacked over another card.
      if(shouldNotifyRoutine(diff.length,performance.now(),lastNoticeAt)&&
        !document.querySelector('dialog[open]')&&!otherNewsCardVisible()){
        lastNoticeAt=performance.now()
        view.showNotice(state)
      }
    }catch{/* No connection: the next trigger tries again. */}
    finally{asking=false}
  }

  const urgent=()=>void look('urgent')
  // districtPacks.ts sends this when a district file is gone.
  addEventListener('zp-missing',urgent)
  // The same happens to a part of the game that loads on demand.
  addEventListener('vite:preloadError',urgent)
  // multiplayer.ts sends this when the relay closes with 4001 (version mismatch).
  addEventListener('zp-outdated',urgent)
  // multiplayer.ts sends this when the player clicks the outdated status button.
  addEventListener('zp-reload-requested',()=>view.reload())

  if(!proactive)return
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      hiddenAt=Date.now()
      return
    }
    const away=hiddenAt?Date.now()-hiddenAt:0
    hiddenAt=0
    if(away>=returnCheckMs)void look('return',away)
  })
  window.setInterval(()=>{
    if(!document.hidden)void look('poll')
  },pollMs)
  try{
    void navigator.serviceWorker?.getRegistration('/zp/').then(reg=>{
      if(!reg)return
      if(reg.waiting||reg.installing)void look('poll')
      reg.addEventListener('updatefound',()=>void look('poll'))
    }).catch(()=>{})
  }catch{/* Service workers can be unavailable in private contexts. */}
}

import {mayReload} from './autoReload.ts'
import {otherNewsCardVisible,releaseDialog,type ReleaseEntry,type ReleaseState,type ReleaseUi} from './releaseDialog.ts'
import {keepSpot,type Spot} from './season.ts'
import {telemetry} from './telemetry.ts'

declare const __ZP_RELEASE_CHANGES__:readonly string[]|undefined

// A release replaces every hashed file on the site. Active tabs keep working
// inside retainRelease.mjs's 1 h window, so routine deploys stay non-intrusive:
// silent reload on background tab return, relay-pushed batched chat notice with a
// changelog modal during play, returning-player recap on visit, and an urgent
// prompt only on real 404 / protocol mismatch.
const script=/assets\/index-[\w-]+\.js/
/** The entry of this page. Old browsers run a copy from a folder of its own (stableChunks.mjs). */
export const ownScript=(running:string|undefined)=>script.exec(running?.replace(/assets\/old-[\w-]+\//,'assets/')??'')?.[0]
/** Next to the site's page, whichever folder the entry came from. */
const siteFile=(file:string,running:string)=>new URL(file,running.replace(/assets\/old-[\w-]+\//,'assets/'))
const seenKey='zp-seen-changes'

const pollMs=5*60_000
const returnCheckMs=2*60_000
export const silentReloadMs=10*60_000
export const noticeCooldownMs=15*60_000
const urgentThrottleMs=30_000
const urgentQuietMs=10*60_000

/** Extracts the hashed main bundle path from an index.html response. */
export function releaseScript(html:string){
  return script.exec(html)?.[0]
}

/** Whether the page on the site starts another script than this one. */
export function replaced(html:string,running:string|undefined){
  const own=ownScript(running),now=releaseScript(html)
  return !!own&&!!now&&own!==now
}

/** Entries added to the live changelog since this tab's build. */
export function newEntries(recent:readonly ReleaseEntry[],knownPrefixes:ReadonlySet<string>){
  if(!knownPrefixes.size)return []
  return recent.filter(entry=>typeof entry.id==='string'&&!knownPrefixes.has(entry.id.slice(0,8)))
}

/** IDs present in this build that the player has not seen on an earlier visit. Empty on first visit. */
export function unseenBuildIds(currentIds:readonly string[],storedIds:readonly string[]|null){
  if(!storedIds||!currentIds.length)return []
  const seen=new Set(storedIds)
  return currentIds.filter(id=>!seen.has(id))
}

/** Returning after a long background pause can refresh in place without interrupting play. */
export function shouldSilentReload(hiddenMs:number,hasDialog:boolean,urgent:boolean){
  return !urgent&&!hasDialog&&hiddenMs>=silentReloadMs
}

/** Frequent deploys batch into at most one HUD notice per cooldown, and skip purely technical builds. */
export function shouldNotifyRoutine(diffCount:number,now:number,lastNoticeAt:number,cooldown=noticeCooldownMs){
  return diffCount>0&&(lastNoticeAt<0||now-lastNoticeAt>=cooldown)
}

function validPoints(value:unknown):[number,number][]|undefined{
  if(!Array.isArray(value)||!value.length)return undefined
  const out:[number,number][]=[]
  for(const p of value)if(Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]))out.push([p[0],p[1]])
  return out.length?out:undefined
}

function validEntry(value:unknown):value is ReleaseEntry{
  if(!value||typeof value!=='object')return false
  const e=value as Record<string,unknown>
  if(typeof e.id!=='string'||typeof e.date!=='string'||typeof e.text!=='string')return false
  if(e.photo!==undefined&&typeof e.photo!=='string')return false
  if(e.points!==undefined){
    const pts=validPoints(e.points)
    if(pts)e.points=pts
    else delete e.points
  }
  return true
}

function readSeen():string[]|null{
  try{
    const raw=localStorage.getItem(seenKey)
    if(!raw)return null
    const parsed:unknown=JSON.parse(raw)
    return Array.isArray(parsed)?parsed.filter((x):x is string=>typeof x==='string'):null
  }catch{return null}
}

function writeSeen(ids:readonly string[]){
  try{localStorage.setItem(seenKey,JSON.stringify(ids))}catch{/* Private mode. */}
}

async function fetchRecent(base:string){
  try{
    const url=siteFile('../changelog/recent.json',base)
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
  const knownList=typeof __ZP_RELEASE_CHANGES__!=='undefined'?__ZP_RELEASE_CHANGES__:[]
  const known=new Set<string>(knownList)
  const proactive=/^https?:$/.test(location.protocol)&&!location.search.includes('qa')

  let asking=false
  let relayPushes=false
  let nextUrgentAt=0
  let lastNoticeAt=-1
  let urgentShownFor=''
  let state:ReleaseState={mode:'update',urgent:false,entries:[],fallback:[]}
  let hiddenAt=document.hidden?Date.now():0

  async function handleDetected(nextScript:string,running:string,mode:'urgent'|'poll'|'return',hiddenMs=0){
    // Tier 1: player came back after a long break — refresh seamlessly at the exact same spot & ride.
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
    state={mode:'update',urgent:mode==='urgent'||state.urgent,entries:diff,fallback}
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
  }

  async function look(mode:'urgent'|'poll'|'return',hiddenMs=0){
    const now=performance.now()
    if(asking)return
    if(mode==='urgent'&&now<nextUrgentAt)return
    const running=document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src
    if(!running||!ownScript(running))return
    asking=true
    if(mode==='urgent')nextUrgentAt=now+urgentThrottleMs
    try{
      const url=siteFile('../index.html',running)
      url.searchParams.set('fresh',String(Date.now()))
      const page=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(4000)})
      if(!page.ok)return
      const html=await page.text()
      if(!replaced(html,running))return
      await handleDetected(releaseScript(html)??'',running,mode,hiddenMs)
    }catch{/* No connection: the next trigger tries again. */}
    finally{asking=false}
  }

  async function checkRecap(){
    if(!knownList.length)return
    const previous=readSeen()
    writeSeen(knownList)
    const unseen=new Set(unseenBuildIds(knownList,previous))
    if(!unseen.size)return
    const running=document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src
    if(!running||!ownScript(running))return
    const recent=await fetchRecent(running)
    const arrived=recent.filter(entry=>unseen.has(entry.id.slice(0,8)))
    if(!arrived.length)return
    // Give multiplayer chat a moment to connect so the recap lands inside #cityLog when online.
    window.setTimeout(()=>{
      if(state.entries.length||document.querySelector('dialog[open]')||otherNewsCardVisible())return
      view.showNotice({mode:'recap',urgent:false,entries:arrived,fallback:[]})
    },1800)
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
  // multiplayer.ts forwards relay-pushed release script hashes so online tabs skip client polling.
  addEventListener('zp-release',e=>{
    const detail=(e as CustomEvent<{script?:string;relay?:boolean}>).detail
    if(!detail?.script)return
    if(detail.relay)relayPushes=true
    const running=document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src
    const own=ownScript(running)
    if(!running||!own||own===detail.script||asking)return
    asking=true
    void handleDetected(detail.script,running,'poll').catch(()=>{}).finally(()=>{asking=false})
  })
  addEventListener('zp-release-relay',e=>{
    const detail=(e as CustomEvent<{online?:boolean}>).detail
    if(detail&&!detail.online)relayPushes=false
  })

  if(!proactive)return
  void checkRecap()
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
    // Relay-connected tabs receive instant push broadcasts and skip polling index.html.
    if(!document.hidden&&!relayPushes)void look('poll')
  },pollMs)
  try{
    void navigator.serviceWorker?.getRegistration('/zp/').then(reg=>{
      if(!reg)return
      if(reg.waiting||reg.installing)void look('poll')
      reg.addEventListener('updatefound',()=>void look('poll'))
    }).catch(()=>{})
  }catch{/* Service workers can be unavailable in private contexts. */}
}

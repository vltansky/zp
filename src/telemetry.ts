import type {IdleStep} from './idleSeat.ts'
import {deviceOs,inAppBrowser,insideDesktopApp,insideIosApp} from './appShell.ts'
import {clockPeriod,lagMeter,meter,usageMeter,type Send} from './telemetrySummaries.ts'
import {delivery} from './telemetryDelivery.ts'

// A stable pseudonymous key for a signed-in account, so play time and returns can be
// summed per account across devices. It is a salted hash of the member ID: neither the
// ID, the email nor the nickname leaves the browser. The owner maps a key back to a
// nickname by hashing the member IDs in the account store the same way.
// The member is read the way playerSave.ts binds a tab: the tab's account, else the last one.
let account=''
async function accountKeyOf(member:string){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('zp-account:'+member.toLowerCase()))
  return [...new Uint8Array(digest).slice(0,8)].map(b=>b.toString(16).padStart(2,'0')).join('')
}
function watchAccount(){
  if(!globalThis.crypto?.subtle)return
  let member:string|null=null
  try{member=sessionStorage.getItem('zp-wix-player')??localStorage.getItem('zp-wix-last-player')}catch{/* Storage blocked. */}
  if(member)accountKeyOf(member).then(value=>{account=value},()=>{})
}

type Outcome='start'|'done'|'failed'|'restart'|'quit'|'interrupted'

// A welcome admits the player. Failed handshakes during an outage must not
// restart its clock or turn an initial connection into a recovery.
export function connectionMeter(send:Send,watch?:(online:boolean)=>void){
  let online:number|undefined,failed=0
  let outage:{start:number,code:number,reason:string,attempts:number}|undefined
  return {
    welcome(now:number,roomChanged?:boolean){
      if(online!==undefined)return
      online=now
      watch?.(true)
      if(!outage){
        send('zp_connected',failed?{failed_attempts:failed}:undefined)
        failed=0
        return
      }
      const {start,code,reason,attempts}=outage
      outage=undefined
      send('zp_reconnect',{code,reason,attempts,duration_ms:Math.round(now-start),
        ...(roomChanged===undefined?{}:{room_changed:Number(roomChanged)})})
    },
    close(code:number,reason:string,now:number){
      if(outage){outage.attempts++;return}
      if(online===undefined){
        // Report once even when the player leaves before the first welcome.
        // Count later retries locally so an outage cannot flood analytics.
        if(++failed===1)send('zp_join_failed',{code,reason})
        return
      }
      outage={start:now,code,reason,attempts:1}
      const connected_ms=Math.round(now-online)
      online=undefined
      watch?.(false)
      send('zp_disconnect',{code,reason,connected_ms})
    },
    reset(){online=outage=undefined;failed=0;watch?.(false)}
  }
}

// Loading that never ends sends nothing by itself. The first hidden or closed
// page before the game is ready reports how far it got. A player who comes back
// still sends zp_ready, so count a run as lost only without one.
export function loadingMeter(send:Send){
  let done=false, stage='open', percent=0, began=0, starter=0
  let graphics='normal',retry=0
  const spent=new Map<string,number>()
  let step='',before='',mark=0,away=false,hidden=0
  let held:()=>Record<string,number>=()=>({})
  let lobbyFields:()=>Record<string,string>=()=>({})
  // Once the game runs, its faults have nothing to do with the loading wait.
  const status=()=>({stage,percent,starter,graphics,retry,...stage!=='ready'&&held()})
  // Charge the time since the last mark to the step on screen, or to the
  // background: a hidden page draws no frames, so its wait is not slowness.
  function charge(now:number){
    if(step){
      if(away)hidden+=now-mark
      else spent.set(step,(spent.get(step)??0)+now-mark)
    }
    mark=now
  }
  function steps(now:number):Record<string,number>{
    charge(now)
    const out:Record<string,number>={}
    for(const [name,ms] of spent)out[name+'_ms']=Math.round(ms)
    if(step)out.hidden_ms=Math.round(hidden)
    return out
  }
  return {
    at(next:string,n:number,since=0,now=performance.now()){
      charge(now)
      // The percentages are the progress() calls in main.ts.
      step=next!=='city'?'':n<72?'files':n<92?'scene':n<95?'shaders':n<98?'arrivals':'reveal'
      stage=next;percent=n;began=since
    },
    status,steps,
    // The player is still choosing in the lobby. That time is no step of loading.
    choosing(on:boolean,now=performance.now()){
      if(on===(step==='choice'))return
      charge(now)
      if(on){before=step;step='choice'}else step=before
    },
    holding(fields:typeof held){held=fields},
    // The lobby's own state, read when the page is hidden or closed before the city is ready.
    lobbyExit(fields:()=>Record<string,string>){lobbyFields=fields},
    held:()=>held(),
    back(now:number){charge(now);away=false},
    boot(low:boolean,reloaded:boolean){graphics=low?'low':'normal';retry=Number(reloaded)},
    street(){starter=1;send('zp_street',{graphics,retry})},
    ready(){done=true;stage='ready'},
    // The game itself reloads the page for another season or language. The new page
    // is the same visit going on, so this one is not an abandoned load.
    navigating(){done=true},
    leave(now:number){
      const times=steps(now)
      away=true
      if(done)return
      done=true
      send('zp_leave',{...status(),...times,...lobbyFields(),waited_ms:Math.round(now-began)})
    }
  }
}

// One start and one ending per attempt. A start without an ending is a closed page.
export function missionMeter(send:Send){
  let attempt:{id:string,start:number}|undefined
  return (id:string,outcome:Outcome,now:number,stars=0)=>{
    if(outcome==='start')attempt={id,start:now}
    else if(attempt?.id!==id)return
    send('zp_mission',{id,outcome,stars,seconds:attempt?Math.round((now-attempt.start)/1000):0})
    if(outcome!=='start')attempt=undefined
  }
}

// A gathering of the city, src/rally. The player's own steps and their result.
function rallyMeter(send:Send){
  return (what:{kind:string,step:string,detail:string},size:{people:number,mine:number,rank:number,lead:number,seconds:number})=>
    send('zp_rally',{...what,...size})
}

// Shared across the street-to-city handoff. Callers sample only player-controlled
// physics, excluding passengers, respawns and camera movement.
export function movementMeter(send:Send){
  let moved=false,travel=0,drive=0
  return (stage:'street'|'city',mode:'walk'|'drive',meters:number)=>{
    if(!(meters>.0001&&meters<=8)||drive>=10)return
    travel+=meters
    if(!moved&&travel>=.25){
      moved=true
      send('zp_first_move',{stage,mode})
    }
    if(mode==='drive'){
      drive+=meters
      if(drive>=10)send('zp_first_drive',{stage,mode})
    }
  }
}

type Asset='map'|'texture'|'script'|'image'|'media'|'link'|'model'|'other'
const linkKinds=new Set(['modulepreload','preload','stylesheet','manifest','icon','apple-touch-icon'])
// How long a file refused by the host kept a start waiting, and whether it came.
export const refusalKind=(ok:boolean,ms:number)=>ok?'ok-'+(ms<5000?5:ms<15000?15:ms<30000?30:60):'lost'
const refusalKinds=/^(ok-(5|15|30|60)|lost)$/
function assetMeter(send:Send){
  const seen=new Set<string>()
  return (asset:Asset,reason:'timeout'|'http'|'network'|'load'|'challenge'|'busy'='load',rel?:string,status?:number)=>{
    const kind=rel&&(asset==='link'?linkKinds.has(rel):refusalKinds.test(rel))?rel:undefined
    const key=asset+reason+(kind??'')+(status??'')
    if(seen.has(key))return
    seen.add(key)
    send('zp_asset_error',{asset,reason,...kind&&{kind},...status&&{status}})
  }
}

// Observe the actual buttons, including menu alternatives. Shortcuts can
// bypass exposure entirely. Stop observing a feature after its first view.
function observe(shown:(feature:string)=>void){
  const pending=new Map<Element,string>()
  const seen=new Set<string>()
  let observer:IntersectionObserver|undefined
  let ready=false
  // The loading poster and dialogs cover intersecting controls. Re-sample
  // on reveal and dismissal without polling layout in the game loop.
  function reveal(){
    ready=true
    if(document.hidden)return
    for(const item of pending.keys()){
      observer?.unobserve(item)
      observer?.observe(item)
    }
  }
  const again=()=>{if(ready)reveal()}
  document.addEventListener('close',again,true)
  document.addEventListener('visibilitychange',again)
  function expose(button:Element,feature:'games'|'chat'|'photo'|'search'|'map'){
    if(seen.has(feature)||typeof IntersectionObserver==='undefined')return
    observer??=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const name=pending.get(entry.target)
        if(!name||entry.intersectionRatio<.5||document.hidden)continue
        if(entry.target.checkVisibility&&!entry.target.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue
        const box=entry.boundingClientRect
        if(box&&!entry.target.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))continue
        seen.add(name)
        shown(name)
        for(const [item,key] of pending)if(key===name){
          observer?.unobserve(item)
          pending.delete(item)
        }
      }
    },{threshold:.5})
    pending.set(button,feature)
    if(ready)observer.observe(button)
  }
  return {reveal,expose}
}

// Bundle positions move with every build. The index written by faultMap.mjs turns
// a chunk and position into the source file, which stays the same across builds.
// It is fetched only after the first error that has a position.
type FaultIndex={names:string[],chunks:Map<string,string[][]>}
let faultIndex:FaultIndex|undefined,faultIndexAsked=false,faultIndexDone=false
const waitingForIndex=new Set<()=>void>()
function readFaultIndex(text:string):FaultIndex{
  const split=text.indexOf('\n\n')
  const names=text.slice(0,split).split('\n')
  const chunks=new Map<string,string[][]>()
  for(const row of text.slice(split+2).split('\n')){
    const bar=row.indexOf('|')
    if(bar>0)chunks.set(row.slice(0,bar),row.slice(bar+1).split(';').map(line=>line?line.split(' '):[]))
  }
  return {names,chunks}
}
// True when an index exists and is still on its way.
function askFaultIndex(){
  const url=document.querySelector<HTMLMetaElement>('meta[name=zp-faults]')?.content
  if(!url||faultIndex||faultIndexDone)return false
  if(faultIndexAsked)return true
  faultIndexAsked=true
  fetch(url,{credentials:'omit'}).then(r=>r.ok?r.text():'').then(text=>{if(text)faultIndex=readFaultIndex(text)})
    .catch(()=>{}).finally(()=>{faultIndexDone=true;for(const send of waitingForIndex)send();waitingForIndex.clear()})
  return true
}
// The file at a generated line and column, or nothing.
function sourceAt(index:FaultIndex,chunk:string,line:number,column:number){
  const segments=index.chunks.get(chunk)?.[line-1]
  if(!segments?.length)return
  let at=0,found:string|undefined
  for(const segment of segments){
    const [col,file]=segment.split(',')
    at+=parseInt(col,36)
    if(at>column)break
    found=index.names[parseInt(file,36)]
  }
  return found??index.names[parseInt(segments[0].split(',')[1],36)]
}
// assets/transport--YV0uQqR.js -> transport
const chunkOf=(file:string)=>file.replace(/\.js$/,'').replace(/-[\w-]{8}$/,'')
type Place={chunk:string,line:number,column:number}
// Our own published file in a stack frame or error address, never a foreign script.
function placeOf(text:string|undefined,page:string):Place|undefined{
  if(!text)return
  for(const m of text.matchAll(/(https?:\/\/[^\s()]+\/)?assets\/([\w.-]+\.js):(\d+):(\d+)/g)){
    if(m[1])try{if(new URL(m[1]).origin!==new URL(page).origin)continue}catch{continue}
    return {chunk:m[2].replace(/\.js$/,''),line:Number(m[3]),column:Number(m[4])-1}
  }
}
// Dots keep the path inside the characters the relay stores.
const dotted=(file:string)=>file.replace(/[^\w.-]/g,'.').slice(0,60)
function locate(at:Place|undefined){
  if(!at)return ''
  const source=faultIndex&&sourceAt(faultIndex,at.chunk,at.line,at.column)
  return source?dotted(source):chunkOf(at.chunk)
}

// A failed file: its link kind and its own file name without the build hash, never a foreign address.
function resourceName(target:Element|null){
  const element=target as (HTMLLinkElement&HTMLScriptElement)|null
  const address=element?.src||element?.href||''
  const rel=target?.tagName==='LINK'?(element?.rel??'').split(/\s+/).find(Boolean)??'':''
  let file=''
  try{
    const url=new URL(address,location.href)
    const base=url.pathname.split('/').pop()??''
    file=url.origin!==location.origin?'foreign':url.protocol!=='https:'&&url.protocol!=='http:'?'local':chunkOf(base)+(base.match(/\.\w{1,5}$/)?.[0]??'')
  }catch{/* No address, no name. */}
  return [rel,file].filter(Boolean).join(' ').slice(0,80)
}

// The graphics chip family only, never the full renderer string.
let gpuTier:string|undefined
function gpu(){
  if(gpuTier!==undefined)return gpuTier
  gpuTier='unknown'
  try{
    const gl=document.createElement('canvas').getContext('webgl')
    if(!gl)return gpuTier='none'
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    const name=String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)??'')
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    gpuTier=/swiftshader|llvmpipe|softpipe|software/i.test(name)?'software':
      /apple/i.test(name)?'apple':/adreno/i.test(name)?'adreno':/mali/i.test(name)?'mali':
      /powervr|imagination/i.test(name)?'powervr':/nvidia|geforce/i.test(name)?'nvidia':
      /\bamd\b|radeon/i.test(name)?'amd':/intel/i.test(name)?'intel':name?'other':'unknown'
  }catch{/* The tier stays unknown. */}
  return gpuTier
}

// In-app browsers throw into the page, often as it closes, without an error object.
// Send a fixed word for the message and the script, never their text or address.
export function blankError(e:{message?:string,filename?:string,lineno?:number,colno?:number},page:string){
  const text=e.message??'',file=e.filename??''
  const kind=!text?'none':/^Script error/i.test(text)?'script':/ResizeObserver loop/.test(text)?'resize':
    /\bJava (?:object|bridge|exception)/i.test(text)?'java':
    text.match(/^(?:Uncaught )?((?:Type|Range|Reference|Syntax|Security)?Error)\b/)?.[1]??'other'
  let from='none'
  if(file)try{
    const url=new URL(file),home=new URL(page),folder=(path:string)=>path.replace(/index\.html$/,'')
    from=url.origin!==home.origin?'foreign':folder(url.pathname)===folder(home.pathname)?'page':'own'
  }catch{from='foreign'}
  return `blank ${kind} ${from} ${Number(e.lineno)||0}:${Number(e.colno)||0}`
}

const campaignFields=['utm_source','utm_medium','utm_campaign','utm_content','utm_term']

function attribution(referrer:string,get:(key:string)=>unknown){
  const fields:Record<string,string>={referrer:'direct',referring_domain:'direct'}
  try{
    const url=new URL(referrer)
    if(url.protocol==='https:'||url.protocol==='http:'){
      fields.referrer=url.origin+url.pathname
      fields.referring_domain=url.hostname
    }
  }catch{/* Empty or invalid referrer. */}
  for(const key of campaignFields){
    const value=get(key)
    if(typeof value==='string'&&value.trim())fields[key]=value.trim().slice(0,200)
  }
  return fields
}

function sessionAttribution(params:URLSearchParams,persist:boolean){
  const key='zp-attribution'
  if(persist)try{
    const saved=JSON.parse(sessionStorage.getItem(key)??'null')
    // Reapply the same allowlist to data read from shared origin storage.
    if(typeof saved?.referrer==='string')return attribution(saved.referrer,name=>saved[name])
  }catch{/* Storage blocked or corrupt. */}
  const first=attribution(document.referrer,name=>params.get(name))
  if(persist)try{sessionStorage.setItem(key,JSON.stringify(first))}catch{/* Keep it in memory. */}
  return first
}

const appKey='zp-android-app'
/** The Android app opens this page in Chrome and names itself as the referrer of its first page.
 * The tab remembers it, because sign-in comes back with another referrer. */
export function insideAndroidApp(){
  const opened=/^android-app:\/\/com\.vltansky\.zp(\/|$)/.test(document.referrer??'')
  try{
    if(opened)sessionStorage.setItem(appKey,'1')
    return opened||sessionStorage.getItem(appKey)==='1'
  }catch{return opened}
}

// Android tells a site nothing about installs, so the first start stands for one.
// The app shares storage with Chrome: installing it again is not counted twice.
function firstAppStart(){
  const key='zp-android-app-started'
  try{
    if(localStorage.getItem(key)!==null)return false
    localStorage.setItem(key,'1')
    // Storage that forgets would turn every start into an install.
    return localStorage.getItem(key)==='1'
  }catch{return false}
}

// The family only, never a version. Browsers built on Chrome or Safari open pages
// ahead in their own ways, so the ones that name themselves count as other.
function browserFamily(agent:string){
  return /Edg|OPR\/|OPiOS|OPT\/|SamsungBrowser|YaBrowser|Vivaldi|DuckDuckGo|Ddg\//.test(agent)?'other':
    /Firefox\/|FxiOS/.test(agent)?'firefox':
    /Chrome\/|CriOS/.test(agent)?'chrome':
    /Version\/[\d.]+ .*Safari\//.test(agent)?'safari':'other'
}

// How this page came to be: enough to tell a browser reloading a background tab
// from a person, a frame or our own reload. Read before the attribution is saved,
// or every tab would look seen. The reload guards need the same tab storage.
function arrival(){
  const type=(globalThis.performance?.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming|undefined)?.type??''
  let tab_seen='blocked'
  try{tab_seen=sessionStorage.getItem('zp-attribution')==null?'no':'yes'}catch{/* Storage blocked. */}
  return {
    nav:/^(navigate|reload|back_forward|prerender)$/.test(type)?type:'unknown',
    shown:(document as Document&{prerendering?:boolean}).prerendering?'prerender':document.hidden?'hidden':'visible',
    framed:window.top===window?'no':'yes',
    tab_seen
  }
}

// Keep one ID for 30 days. Failures retain the run ID without exposing exception details.
function browserIdentity(run:string){
  const key='zp-analytics'
  let failure='read_failed'
  try{
    const saved=localStorage.getItem(key)
    const [id,expiry]=saved?.split(':')??[]
    const valid=/^[a-f0-9-]{36}$/.test(id)&&Number.isFinite(Number(expiry))
    const now=Date.now()
    if(valid&&Number(expiry)>now)return {distinct_id:id,id_storage:'reused'}
    failure='write_failed'
    const value=run+':'+(now+30*86400000)
    localStorage.setItem(key,value)
    // Verify new writes only. A mismatch can also mean another tab wrote concurrently.
    failure='verify_failed'
    if(localStorage.getItem(key)===value){
      return {distinct_id:run,id_storage:saved==null?'created':valid?'rotated':'replaced'}
    }
  }catch{/* Storage is optional even when reading the browser property throws. */}
  return {distinct_id:run,id_storage:failure}
}

function connect(){
  if(typeof window==='undefined')return
  // The public root and Wix's older entry points serve the same game build.
  const misto=location.origin==='https://mistoua.com'&&location.pathname==='/'
  if((!misto&&!/^https:\/\/(www\.)?vltansky\.com\/zp(?:\/(?:index\.html)?)?$/.test(location.origin+location.pathname))
    ||navigator.doNotTrack==='1'
    ||('globalPrivacyControl' in navigator&&navigator.globalPrivacyControl))return
  const params=new URLSearchParams(location.search)
  if(params.has('qa'))return
  watchAccount()
  const mode=params.get('telemetry')
  // Existing dashboards exclude probes. Automated browsers also need a separate
  // label even when testing the plain production URL without query parameters.
  const automation=mode==='automation'||navigator.webdriver?'yes':'no'
  const probe=mode==='probe'||automation==='yes'?'yes':'no'
  const opened=arrival()
  const referral=sessionAttribution(params,probe==='no')
  // Attribute this navigation, even in a tab with an earlier campaign.
  // Never report the view hash, shared photo token or a sender identifier.
  const via=params.get('via')
  const photoSource=via==='photo'||via==='published'||via==='transfer'?via:undefined
  const run=crypto.randomUUID()
  const {distinct_id,id_storage}=probe==='no'?browserIdentity(run):{distinct_id:run,id_storage:undefined}
  const build=document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src.match(/index-([\w-]+)\.js/)?.[1]??'unknown'
  // iPads report a Mac with a touch screen.
  const agent=navigator.userAgent??'',touch=navigator.maxTouchPoints??0
  const device=/Android|iPhone|iPad|iPod|Mobile/.test(agent)||/Mac/.test(agent)&&touch>1?'phone':'desktop'
  // Coarse, bounded runtime traits only — never send raw userAgent, screen size, or GPU strings.
  const os=deviceOs(agent,touch),webview=inAppBrowser(agent)?'yes':'no'
  // Any copy opened from its own icon, the app too if a phone hides the referrer.
  const app=insideIosApp()?'ios':insideDesktopApp()?'desktop':insideAndroidApp()?'android':globalThis.matchMedia?.('(display-mode: standalone)').matches?'standalone':'none'
  const rawDpr=window.devicePixelRatio
  const dpr=Math.min(3,Math.max(1,Math.round(Number.isFinite(rawDpr)&&rawDpr>0?rawDpr:1)))
  const deliver=delivery({distinct_id,run,build,device,os,webview,app,dpr,probe,automation},probe==='no')
  const send:Send=(event,data)=>deliver.send(event,{
    ...photoSource&&(event==='zp_open'||event==='zp_started'||event==='zp_first_move')&&{
      photo_source:photoSource,photo_visitor:id_storage==='created'?'new':
        id_storage==='reused'||id_storage==='rotated'?'returning':'unknown'},
    ...(event==='zp_open'||event==='zp_started'||event==='zp_play'?referral:{}),...event==='zp_started'&&{site:misto?'misto':'legacy'},...event==='zp_play'&&{gpu:gpu()},...account&&(event==='zp_play'||event==='zp_ready')&&{account},...data})
  // One load in ten describes the network well enough. The weight restores the total.
  const weight=probe==='yes'?1:10,measured=weight===1||parseInt(run.slice(0,4),16)%10===0
  const play=meter(send),lag=lagMeter((event,data)=>{if(measured)send(event,{...data,weight})})
  const loading=loadingMeter(send),usage=usageMeter(send,play.districts),seen=new Set<string>()
  let clues:(()=>Record<string,string|number>)|undefined
  function fault(issue:string,error?:unknown,resource='',hint='',place?:Place){
    if(seen.size>=12)return
    // The error class, never its message, and where it came from: the source file
    // once the index is here, otherwise the chunk, which keeps its name across builds.
    const kind=error instanceof Error?(error.name.match(/^[a-zA-Z]{1,32}$/)?.[0]??'Error'):''
    const at=place??placeOf(error instanceof Error?error.stack:undefined,location.href)
    const detail=(where:string)=>kind?(kind+(where?' '+where:'')).trim():
      typeof error==='number'?String(error)+(hint?' '+hint:''):[hint,where].filter(Boolean).join(' ')
    const key=issue+kind+(typeof error==='number'?String(error):'')+hint+resource+(at?at.chunk+at.line+':'+at.column:'')
    if(seen.has(key))return
    seen.add(key)
    const report=()=>{
      send('zp_fault',{issue,detail:detail(locate(at)),gpu:gpu(),...loading.status(),...play.company(),
        ...issue==='webgl'&&{shown:document.hidden?'hidden':'visible'},...issue==='webgl'&&clues?.(),...resource&&{resource}})
      // A lost picture often ends the visit. Its losses divide by play time, so send both.
      if(issue==='webgl'){play.flush();usage.flush()}
    }
    // Give the index a moment, so the first error already names its source file.
    if(at&&askFaultIndex()){
      let sent=false
      const once=()=>{if(!sent){sent=true;report()}}
      waitingForIndex.add(once)
      setTimeout(once,1500)
      return
    }
    report()
  }
  let visibleSince=0,online=false,timer:number|undefined
  function check(){if(!document.hidden)lag.check(performance.now())}
  // The clock belongs to one visible multiplayer session. A throttled hidden
  // timer or a gap between reconnects must never be charged to the player.
  function watch(){
    if(timer!==undefined)window.clearInterval(timer)
    timer=undefined
    if(online&&!document.hidden){
      check()
      timer=window.setInterval(check,clockPeriod)
    }
  }
  const flushes:(()=>void)[]=[]
  function away(){
    watch()
    deliver.together(()=>{
      lag.reset();lag.flush();play.flush();usage.flush()
      for(const fn of flushes)fn()
      loading.leave(performance.now())
    })
  }
  // Page-lifetime listeners register before game initialization and survive bfcache restores.
  const asset=assetMeter(send)
  window.addEventListener('error',e=>{
    if(e.target===window){
      if(e.error)return fault('runtime',e.error)
      const blank=blankError(e,location.href)
      return fault('runtime',undefined,'',blank,e.filename?placeOf(e.filename+':'+e.lineno+':'+e.colno,location.href):undefined)
    }
    // The tag and our own file name, never user text, arbitrary custom element names or foreign addresses.
    const target=e.target as Element|null,tag=target?.tagName??''
    asset(tag==='SCRIPT'?'script':tag==='IMG'?'image':tag==='LINK'?'link':tag==='AUDIO'||tag==='VIDEO'?'media':'other','load',(e.target as HTMLLinkElement|null)?.rel)
    fault('resource',undefined,/^(IMG|SCRIPT|LINK|AUDIO|VIDEO|SOURCE)$/.test(tag)?tag:'other',resourceName(target))
  },true)
  window.addEventListener('unhandledrejection',e=>fault('promise',e.reason))
  document.addEventListener('webglcontextlost',e=>fault('webgl',undefined,'',(e.target as Element|null)?.tagName==='CANVAS'?'canvas':'other'),true)
  for(const type of ['keydown','pointerdown','touchstart'])window.addEventListener(type,play.input,{passive:true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)away()
    else{visibleSince=performance.now();loading.back(visibleSince);watch()}
  })
  window.addEventListener('pagehide',()=>{online=false;for(const send of waitingForIndex)send();waitingForIndex.clear();away()})
  send('zp_open',{...opened,browser:browserFamily(agent),...id_storage&&{id_storage}})
  if(app==='android'&&probe==='no'&&firstAppStart())send('zp_app_first_start')
  document.addEventListener('click',e=>{
    const link=(e.target as Element|null)?.closest?.('a.androidApk')
    if(link)send('zp_app_download',{from:link.closest('#installSheet')?'install':'menu'})
  },true)
  // A pong spanning a background pause measures browser suspension too.
  function pong(ms:number,now:number){
    if(!document.hidden&&now-ms>=visibleSince)lag.pong(ms,now)
  }
  const connection=connectionMeter(send,connected=>{online=connected;watch()})
  const controls=observe(usage.shown)
  let message=0
  const stages=new Set<string>()
  function stage(next:string,n:number,since=0){
    loading.at(next,n,since)
    if(stages.has(next))return
    stages.add(next)
    send('zp_stage',{stage:next})
  }
  // Steps of the lobby, each once, under the name of a stage: run_ms tells when.
  // The longest wait for a press goes along as one of four words.
  let slowest=0
  const presses=typeof PerformanceObserver==='undefined'||!PerformanceObserver.supportedEntryTypes?.includes('event')?undefined:
    new PerformanceObserver(list=>{for(const e of list.getEntries())if(/^(pointer|key|click)/.test(e.name))slowest=Math.max(slowest,e.duration)})
  try{presses?.observe({type:'event',durationThreshold:104} as PerformanceObserverInit)}catch{/* Only the press delays are missing then. */}
  function lobbyStep(step:'open'|'early'|'place'|'weather'|'ready'|'hidden'|'go'){
    const name='lobby-'+step
    if(stages.has(name))return
    stages.add(name)
    send('zp_stage',{stage:name})
    if(step!=='go'||!presses)return
    // The last press is still on its way to the observer.
    setTimeout(()=>{
      presses.disconnect()
      send('zp_stage',{stage:'lobby-press-'+(slowest<300?'fast':slowest<1000?'300':slowest<3000?'1000':'3000')})
    },1000)
  }
  return {...play,lobby:lobbyStep,choosing:loading.choosing,fault,clues:(report:typeof clues)=>{clues=report},asset,move:movementMeter(send),expose:controls.expose,
    photoShare:(action:'attempt'|'handoff'|'cancel'|'failed'|'copy_link'|'copy_caption'|'copy_image'|'download'|'publish',
      format:'original'|'post'|'story'|'reel',surface:'gallery'|'card'|'telegram'|'instagram',link:'photo'|'published'|'none'='none')=>
      send('zp_photo_share',{action,format,surface,link}),
    idle:(action:IdleStep)=>send('zp_idle',{action}),
    voice:(data:Record<string,string|number>)=>send('zp_voice',data),
    voiceQuality:(data:Record<string,string|number>)=>send('zp_voice_quality',data),
    confirmed:()=>send('zp_chat_confirmed',{sequence:++message}),
    // Sign-up and sign-in, one point per step. A failure also goes out as zp_fault, which
    // the relay already stores, so it shows even before the relay learns zp_account.
    account(step:'start'|'ok'|'fail'|`ref_${string}`,way:string,reason=''){
      send('zp_account',{step,way,reason})
      if(step==='fail')fault('account',undefined,'',(way+' '+reason).trim())
    },
    match:(data:Record<string,string|number>)=>send('zp_match',data),
    perf:(data:Record<string,string|number>)=>send('zp_perf',{gpu:gpu(),...data}),
    onFlush:(fn:()=>void)=>{flushes.push(fn)},
    lag,ping:check,pong,connection,
    loading:stage,street:loading.street,boot:loading.boot,holding:loading.holding,lobbyExit:loading.lobbyExit,navigating:loading.navigating,used:usage.used,mission:missionMeter(send),rally:rallyMeter(send),football:(step:string,detail:string,size:Record<string,number>)=>send('zp_football',{step,detail,...size}),
    killed:(stage:string,seconds:number,sure:boolean,low:boolean)=>send('zp_killed',{stage,seconds,sure:Number(sure),graphics:low?'low':'normal'}),
    ready(began=0){
      const now=performance.now(),times=loading.steps(now)
      loading.ready();controls.reveal()
      send('zp_ready',{...loading.status(),...loading.held(),...times,load_ms:Math.round(now-began)})
    }}
}

function initialize(){
  try{return connect()}catch{return undefined}
}
export const telemetry=initialize()

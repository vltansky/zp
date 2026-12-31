type Send=(event:string,data?:Record<string,string|number>)=>void
type Mode='walk'|'drive'|'ride'
type Outcome='start'|'done'|'failed'|'restart'|'quit'|'interrupted'

const clockPeriod=50

// Aggregate on the client. Host identity is only used locally to avoid
// counting the time between two unrelated traffic streams as a stall.
export function lagMeter(send:Send){
  let host:string|undefined,last=0,start:number|undefined
  let pongs=0,rtt=0,maxRtt=0,gaps=0,total=0,maxGap=0,late=0,expired=0
  let previous:number|undefined,stallEnd=-Infinity,stalls=0,maxDelay=0
  let stalled=0,maxStalled=0,network=0,maxNetwork=0
  // A socket event may run before an overdue timer. Observe both, and count
  // one blocked interval even when several replies were waiting behind it.
  function check(now:number){
    if(previous!==undefined){
      const delay=now-previous-clockPeriod
      if(delay>=clockPeriod){
        stallEnd=now
        stalls++
        maxDelay=Math.max(maxDelay,delay)
      }
    }
    previous=now
  }
  function flush(){
    const clean=pongs-stalled
    if(pongs||gaps||stalls)send('zp_lag',{pongs,gaps,late,expired,
      browser_stalls:stalls,stalled_pongs:stalled,network_pongs:clean,
      ...(stalls?{browser_stall_max_ms:Math.round(maxDelay)}:{}),
      ...(stalled?{stalled_rtt_max_ms:Math.round(maxStalled)}:{}),
      ...(clean?{network_rtt_avg_ms:Math.round(network/clean),network_rtt_max_ms:Math.round(maxNetwork)}:{}),
      ...(pongs?{rtt_avg_ms:Math.round(rtt/pongs),rtt_max_ms:Math.round(maxRtt)}:{}),
      ...(gaps?{gap_avg_ms:Math.round(total/gaps),gap_max_ms:Math.round(maxGap)}:{})})
    // A pending ping can span report windows. Only reset its overlap history
    // when the page hides or the connection changes.
    stalls=maxDelay=stalled=maxStalled=network=maxNetwork=0
    pongs=rtt=maxRtt=gaps=total=maxGap=late=expired=0
    start=undefined
  }
  function tick(now:number){
    start??=now
    if(now-start>=30000)flush()
  }
  function gap(now:number){
    const ms=now-last
    gaps++;total+=ms;maxGap=Math.max(maxGap,ms)
    if(ms>=400)late++
  }
  return {
    check,
    pong(ms:number,now:number){
      check(now)
      // A freeze may overlap genuine latency. Never subtract the whole freeze
      // from RTT or put a mixed sample into the network estimate.
      if(stallEnd>now-ms){stalled++;maxStalled=Math.max(maxStalled,ms)}
      else{network+=ms;maxNetwork=Math.max(maxNetwork,ms)}
      pongs++;rtt+=ms;maxRtt=Math.max(maxRtt,ms)
      tick(now)
    },
    sample(name:string,now:number){
      if(name===host)gap(now)
      host=name;last=now
      tick(now)
    },
    expire(now:number){
      if(host!==undefined){gap(now);expired++;host=undefined;tick(now)}
    },
    leave(){host=undefined},
    reset(){host=previous=undefined;stallEnd=-Infinity;flush()}
  }
}

// Whether the processor or the graphics card holds the frames up: script time
// of a frame in seconds, and how far the frame budget has already stepped down.
type Effort={script:number;steps:readonly [number,number]}

export function meter(send:Send){
  let total=0, started=false, idle=Infinity, seconds=0, frames=0, slow=0, worst=0
  let vehicle:string|undefined, view:string|undefined
  let script=0,effort:Effort|undefined
  // Other players drawn nearby, those of them drawn in full, and online, as of the
  // last frame. Unknown outside the shared city.
  let near:number|undefined,whole=0,others=0,nearSum=0,wholeSum=0,othersSum=0
  const distance={walk:0,drive:0,ride:0}
  function flush(){
    if(!frames)return
    send('zp_play',{seconds:+seconds.toFixed(3),walk_m:+distance.walk.toFixed(2),
      drive_m:+distance.drive.toFixed(2),ride_m:+distance.ride.toFixed(2),fps:Math.round(frames/seconds),
      slow_s:+slow.toFixed(3),worst_ms:Math.round(worst*1000),...vehicle&&{vehicle},...view&&{view},
      ...effort&&{script_ms:+(1000*script/frames).toFixed(1),pixel_step:effort.steps[0],relief:effort.steps[1]},
      ...near!==undefined&&{near:+(nearSum/seconds).toFixed(1),near_full:+(wholeSum/seconds).toFixed(1),online:Math.round(othersSum/seconds)}})
    nearSum=wholeSum=othersSum=script=seconds=frames=slow=worst=distance.walk=distance.drive=distance.ride=0
  }
  return {
    flush,
    input(){idle=0},
    crowd(now?:number,online=0,full=0){
      // One record is either solo or shared, so losses divide by the right play time.
      if((now===undefined)!==(near===undefined))flush()
      near=now
      others=online
      whole=full
    },
    company:():Record<string,number>=>near===undefined?{}:{near,near_full:whole,online:others},
    frame(dt:number,active:boolean,meters:number,mode:Mode,by?:string,quality?:string,now?:Effort){
      if(!active||dt<=0){flush();return}
      // One record holds one vehicle and one picture quality, so time adds up by either.
      if(by!==vehicle||quality!==view){flush();vehicle=by;view=quality}
      idle+=dt
      // Ignore suspended frames and discontinuities from spawning or changing places.
      if(dt>2)return
      if(meters>0.0001&&meters<=8){
        idle=0
        distance[mode]+=meters
      }
      if(idle>30){flush();return}
      if(!started){started=true;send('zp_started')}
      // Vehicle, visibility and quality changes flush segments, but the minute spans the run.
      if(total<60&&(total+=dt)>=60)send('zp_active60')
      seconds+=dt
      frames++
      nearSum+=(near??0)*dt
      wholeSum+=whole*dt
      othersSum+=others*dt
      effort=now
      if(now)script+=now.script
      // An average hides stutter. Below 20 fps the car stops feeling connected to the wheel.
      if(dt>.05)slow+=dt
      if(dt>worst)worst=dt
      if(seconds>=30)flush()
    }
  }
}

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
  let step='',mark=0,away=false,hidden=0
  let held:()=>Record<string,number>=()=>({})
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
    holding(fields:typeof held){held=fields},
    held:()=>held(),
    back(now:number){charge(now);away=false},
    boot(low:boolean,reloaded:boolean){graphics=low?'low':'normal';retry=Number(reloaded)},
    street(){starter=1;send('zp_street',{graphics,retry})},
    ready(){done=true;stage='ready'},
    leave(now:number){
      const times=steps(now)
      away=true
      if(done)return
      done=true
      send('zp_leave',{...status(),...times,waited_ms:Math.round(now-began)})
    }
  }
}

// What a visit tried, once per choice: a share of visits, not a count of taps.
// Callers pass fixed names only. The pattern is a second guard: sentences, addresses
// and Cyrillic text do not fit it. The cap bounds what one page load can send.
export function choiceMeter(send:Send){
  const seen=new Set<string>()
  return (feature:string,choice='')=>{
    const key=feature+' '+choice
    if(seen.size>=80||seen.has(key)||!/^[\w-]{1,24} [\w-]{0,24}$/.test(key))return
    seen.add(key)
    send('zp_use',{feature,choice})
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

type Asset='map'|'texture'|'script'|'image'|'media'|'link'|'other'
const linkKinds=new Set(['modulepreload','preload','stylesheet','manifest','icon','apple-touch-icon'])
function assetMeter(send:Send){
  const seen=new Set<string>()
  return (asset:Asset,reason:'timeout'|'http'|'network'|'load'='load',rel?:string,status?:number)=>{
    const kind=asset==='link'&&rel&&linkKinds.has(rel)?rel:undefined
    const key=asset+reason+(kind??'')+(status??'')
    if(seen.has(key))return
    seen.add(key)
    send('zp_asset_error',{asset,reason,...kind&&{kind},...status&&{status}})
  }
}

// Observe the actual buttons, including menu alternatives. Shortcuts can
// bypass exposure entirely. Stop observing a feature after its first view.
function observe(send:Send){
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
        send('zp_exposed',{feature:name})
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

// In-app browsers throw into the page, often as it closes, without an error object.
// Send a fixed word for the message and the script, never their text or address.
export function blankError(e:{message?:string,filename?:string,lineno?:number,colno?:number},page:string){
  const text=e.message??'',file=e.filename??''
  const kind=!text?'none':/^Script error/i.test(text)?'script':/ResizeObserver loop/.test(text)?'resize':
    /\bJava (?:object|bridge|exception)/i.test(text)?'java':
    text.match(/^(?:Uncaught )?((?:Type|Range|Reference|Syntax|Security)?Error)\b/)?.[1]??'other'
  let from='none'
  if(file)try{
    const url=new URL(file),home=new URL(page)
    from=url.origin!==home.origin?'foreign':url.pathname===home.pathname?'page':'own'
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
  // Wix resolves both public links to /zp/index.html before the game starts.
  if(typeof window==='undefined'||!/^https:\/\/(www\.)?vltansky\.com\/zp(?:\/(?:index\.html)?)?$/.test(location.origin+location.pathname)
    ||navigator.doNotTrack==='1'
    ||('globalPrivacyControl' in navigator&&navigator.globalPrivacyControl))return
  const params=new URLSearchParams(location.search)
  if(params.has('qa'))return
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
  const os=/iPhone|iPad|iPod/.test(agent)||/Mac/.test(agent)&&touch>1?'ios':
    /Android/.test(agent)?'android':
    /Mac/.test(agent)?'mac':
    /Windows|Win32|Win64|WOW64/.test(agent)?'win':
    /Linux|X11/.test(agent)?'linux':'other'
  const webview=/Instagram|Telegram|FBAN|FBAV|FB_IAB|TikTok|BytedanceWebview|musical_ly|Viber|\bLine\/|; wv\)|\bwv\b/i.test(agent)
    ||/iPhone|iPad|iPod/.test(agent)&&/AppleWebKit/.test(agent)&&!/Safari\/|CriOS|FxiOS|EdgiOS|OPiOS/.test(agent)?'yes':'no'
  const rawDpr=window.devicePixelRatio
  const dpr=Math.min(3,Math.max(1,Math.round(Number.isFinite(rawDpr)&&rawDpr>0?rawDpr:1)))
  const send:Send=(event,data)=>{
    try{
      const body=JSON.stringify({api_key:'phc_xfprmQ5xhrqHBfVScH6MFTGjxTUd7km2WDt9MbBU6rgQ',event,properties:{
        distinct_id,run,build,device,os,webview,dpr,probe,automation,coverage:1,run_ms:Math.round(globalThis.performance?.now()??0),$process_person_profile:false,$geoip_disable:true,
        ...photoSource&&(event==='zp_open'||event==='zp_started'||event==='zp_first_move')&&{
          photo_source:photoSource,photo_visitor:id_storage==='created'?'new':
            id_storage==='reused'||id_storage==='rotated'?'returning':'unknown'},
        ...(event==='zp_open'||event==='zp_started'||event==='zp_play'?referral:{}),...data}})
      // POST survives navigation without cookies, a Referer header or a preflight.
      void fetch('https://us.i.posthog.com/i/v0/e/',{method:'POST',body,keepalive:true,
        credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{})
    }catch{/* Blocked analytics must never interrupt rendering. */}
  }
  const play=meter(send),lag=lagMeter(send),loading=loadingMeter(send),seen=new Set<string>()
  let clues:(()=>Record<string,string|number>)|undefined
  function fault(issue:string,error?:unknown,resource='',hint=''){
    if(seen.size>=12)return
    // Keep the bundle position for debugging without arbitrary messages, chat or URLs.
    const detail=error instanceof Error?
      (error.constructor.name.match(/^[a-zA-Z]{1,32}$/)?.[0]??'Error')+' '+(error.stack?.match(/\.js:(\d+:\d+)/)?.[1]??''):
      typeof error==='number'?String(error):hint
    const key=issue+detail+resource
    if(seen.has(key))return
    seen.add(key)
    send('zp_fault',{issue,detail,...loading.status(),...play.company(),...issue==='webgl'&&clues?.(),...resource&&{resource}})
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
  function away(){watch();lag.reset();play.flush();loading.leave(performance.now())}
  // Page-lifetime listeners register before game initialization and survive bfcache restores.
  const asset=assetMeter(send)
  window.addEventListener('error',e=>{
    if(e.target===window)return fault('runtime',e.error,'',blankError(e,location.href))
    // Never send asset paths, user text or arbitrary custom element names.
    const tag=(e.target as Element|null)?.tagName??''
    asset(tag==='SCRIPT'?'script':tag==='IMG'?'image':tag==='LINK'?'link':tag==='AUDIO'||tag==='VIDEO'?'media':'other','load',(e.target as HTMLLinkElement|null)?.rel)
    fault('resource',undefined,/^(IMG|SCRIPT|LINK|AUDIO|VIDEO|SOURCE)$/.test(tag)?tag:'other')
  },true)
  window.addEventListener('unhandledrejection',e=>fault('promise',e.reason))
  document.addEventListener('webglcontextlost',()=>fault('webgl'),true)
  for(const type of ['keydown','pointerdown','touchstart'])window.addEventListener(type,play.input,{passive:true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)away()
    else{visibleSince=performance.now();loading.back(visibleSince);watch()}
  })
  window.addEventListener('pagehide',()=>{online=false;away()})
  send('zp_open',{...opened,browser:browserFamily(agent),...id_storage&&{id_storage}})
  // A pong spanning a background pause measures browser suspension too.
  function pong(ms:number,now:number){
    if(!document.hidden&&now-ms>=visibleSince)lag.pong(ms,now)
  }
  const connection=connectionMeter(send,connected=>{online=connected;watch()})
  const controls=observe(send)
  let message=0
  const stages=new Set<string>()
  function stage(next:string,n:number,since=0){
    loading.at(next,n,since)
    if(stages.has(next))return
    stages.add(next)
    send('zp_stage',{stage:next})
  }
  return {...play,fault,clues:(report:typeof clues)=>{clues=report},asset,move:movementMeter(send),expose:controls.expose,
    photoShare:(action:'attempt'|'handoff'|'cancel'|'failed'|'copy_link'|'copy_caption'|'copy_image'|'download'|'publish',
      format:'original'|'post'|'story'|'reel',surface:'gallery'|'card'|'telegram'|'instagram',link:'photo'|'published'|'none'='none')=>
      send('zp_photo_share',{action,format,surface,link}),
    idle:(action:'ask'|'away'|'back'|'leave'|'return')=>send('zp_idle',{action}),
    confirmed:()=>send('zp_chat_confirmed',{sequence:++message}),lag,ping:check,pong,connection,
    loading:stage,street:loading.street,boot:loading.boot,holding:loading.holding,used:choiceMeter(send),mission:missionMeter(send),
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

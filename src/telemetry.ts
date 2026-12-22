type Send=(event:string,data?:Record<string,string|number>)=>void
type Mode='walk'|'drive'|'ride'

export function meter(send:Send){
  let started=false, idle=Infinity, seconds=0, frames=0
  const distance={walk:0,drive:0,ride:0}
  function flush(){
    if(!frames)return
    send('zp_play',{seconds:+seconds.toFixed(3),walk_m:+distance.walk.toFixed(2),
      drive_m:+distance.drive.toFixed(2),ride_m:+distance.ride.toFixed(2),fps:Math.round(frames/seconds)})
    seconds=frames=distance.walk=distance.drive=distance.ride=0
  }
  return {
    flush,
    input(){idle=0},
    frame(dt:number,active:boolean,meters:number,mode:Mode){
      if(!active||dt<=0){flush();return}
      idle+=dt
      // Ignore suspended frames and discontinuities from spawning or changing places.
      if(dt>2)return
      if(meters>0.0001&&meters<=8){
        idle=0
        distance[mode]+=meters
      }
      if(idle>30){flush();return}
      if(!started){started=true;send('zp_started')}
      seconds+=dt
      frames++
      if(seconds>=30)flush()
    }
  }
}

// A welcome admits the player. Failed handshakes during an outage must not
// restart its clock or turn an initial connection into a recovery.
export function connectionMeter(send:Send){
  let online:number|undefined
  let outage:{start:number,code:number,reason:string,attempts:number}|undefined
  return {
    welcome(now:number){
      if(online!==undefined)return
      online=now
      if(!outage)return send('zp_connected')
      const {start,code,reason,attempts}=outage
      outage=undefined
      send('zp_reconnect',{code,reason,attempts,duration_ms:Math.round(now-start)})
    },
    close(code:number,reason:string,now:number){
      if(outage){outage.attempts++;return}
      if(online===undefined)return
      outage={start:now,code,reason,attempts:1}
      const connected_ms=Math.round(now-online)
      online=undefined
      send('zp_disconnect',{code,reason,connected_ms})
    },
    reset(){online=outage=undefined}
  }
}

function connect(){
  // Wix resolves both public links to /zp/index.html before the game starts.
  if(typeof window==='undefined'||!/^https:\/\/(www\.)?vltansky\.com\/zp(?:\/(?:index\.html)?)?$/.test(location.origin+location.pathname)
    ||new URLSearchParams(location.search).has('qa')||navigator.doNotTrack==='1'
    ||('globalPrivacyControl' in navigator&&navigator.globalPrivacyControl))return
  const mode=new URLSearchParams(location.search).get('telemetry')
  // Existing dashboards exclude probes. Automated browsers also need a separate
  // label even when testing the plain production URL without query parameters.
  const automation=mode==='automation'||navigator.webdriver?'yes':'no'
  const probe=mode==='probe'||automation==='yes'?'yes':'no'
  const run=crypto.randomUUID()
  let distinct_id:string=run
  // Rotate the anonymous browser ID after 30 days. Blocked storage falls back to one visit.
  if(probe==='no')try{
    const key='zp-analytics',saved=localStorage.getItem(key)
    const [id,expiry]=saved?.split(':')??[]
    if(/^[a-f0-9-]{36}$/.test(id)&&Number(expiry)>Date.now())distinct_id=id
    else localStorage.setItem(key,run+':'+(Date.now()+30*86400000))
  }catch{/* Private browsing. */}
  const build=document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src.match(/index-([\w-]+)\.js/)?.[1]??'unknown'
  const send:Send=(event,data)=>{
    try{
      const body=JSON.stringify({api_key:'phc_xfprmQ5xhrqHBfVScH6MFTGjxTUd7km2WDt9MbBU6rgQ',event,properties:{
        distinct_id,run,build,probe,automation,$process_person_profile:false,$geoip_disable:true,...data}})
      // POST survives navigation without cookies, page links or a preflight.
      void fetch('https://us.i.posthog.com/i/v0/e/',{method:'POST',body,keepalive:true,
        credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{})
    }catch{/* Blocked analytics must never interrupt rendering. */}
  }
  const play=meter(send),seen=new Set<string>()
  function fault(issue:string,error?:unknown){
    if(seen.size>=12)return
    // Keep the bundle position for debugging without arbitrary messages, chat or URLs.
    const detail=error instanceof Error?
      (error.constructor.name.match(/^[a-zA-Z]{1,32}$/)?.[0]??'Error')+' '+(error.stack?.match(/\.js:(\d+:\d+)/)?.[1]??''):
      typeof error==='number'?String(error):''
    if(seen.has(issue+detail))return
    seen.add(issue+detail)
    send('zp_fault',{issue,detail})
  }
  // Page-lifetime listeners register before game initialization and survive bfcache restores.
  window.addEventListener('error',e=>fault(e.target===window?'runtime':'resource',e.error),true)
  window.addEventListener('unhandledrejection',e=>fault('promise',e.reason))
  document.addEventListener('webglcontextlost',()=>fault('webgl'),true)
  for(const type of ['keydown','pointerdown','touchstart'])window.addEventListener(type,play.input,{passive:true})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)play.flush()})
  window.addEventListener('pagehide',play.flush)
  send('zp_open')
  return {...play,fault,connection:connectionMeter(send),ready:(began=0)=>send('zp_ready',{load_ms:Math.round(performance.now()-began)})}
}

function initialize(){
  try{return connect()}catch{return undefined}
}
export const telemetry=initialize()

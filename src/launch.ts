import {GroundQueue} from './groundQueue.ts'
import {device} from './deviceProfile.ts'
import {cachedMap,preloadCar,clearPreload} from './streamCache.ts'
import {decodeSurvey,prepareSurvey} from './streamSurvey.ts'
import satellite from '../assets/satellite.jpg'
import rooms from '../assets/window_rooms.webp'
import tavria from '../assets/tavria.glb'
import {prepareRadio} from './radio.ts'
import {directStart} from './menu.ts'
import {startup,progress,failed,openingInput} from './startup.ts'
import {loadsAtOnce} from './launchPolicy.ts'
import {openWorldMap,worldMapOpen} from './worldMap.ts'
// Counts the visit itself, so it must not wait for the city bundle.
import './telemetry.ts'

const skyMap=document.getElementById('skyMap')
skyMap?.addEventListener('click',()=>openWorldMap())
if(skyMap&&window.zpArrival)skyMap.hidden=false

function fetchMap(url:string,from:number,to:number){
  const download=()=>downloadMap(url,from,to)
  return device.mobile?cachedMap(url,download):download()
}
async function downloadMap(url:string,from:number,to:number){
  const response=await fetch(url)
  if(!response.ok)throw Error('Map HTTP '+response.status)
  const length=Number(response.headers.get('content-length'))
  // A CDN can omit Content-Length or apply transfer compression. In either
  // case count the completed map once instead of guessing a byte total.
  if(!length||!response.body||typeof TransformStream==='undefined'||response.headers.has('content-encoding')){
    const bytes=new Uint8Array(await response.arrayBuffer())
    progress(to)
    return bytes
  }
  let loaded=0
  const stream=response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
    transform(chunk,controller){
      loaded+=chunk.length
      progress(Math.min(to,from+Math.floor((to-from)*loaded/length)))
      controller.enqueue(chunk)
    }
  }))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
async function launch(){
  const {opening,full,links}=document.getElementById('data')!.dataset
  // Only surveyed place ids start on foot. Curated photos, guided walks
  // and unknown fragments keep the full scene's pose selection.
  const linked=device.mobile&&links&&location.hash&&!new URLSearchParams(location.search).has('qa')
    ?new Map<string,string>(JSON.parse(links)).get(location.hash.slice(1)):undefined
  // On desktop the aerial loader hands off to the full city. Running a
  // starter renderer there delayed the city and required a second warmup.
  const street=linked??(device.mobile&&directStart?opening:undefined)
  // These images gate the first terrain draw. Discover them before module
  // evaluation starts the optional facade and vegetation downloads.
  if(linked)for(const url of [satellite,rooms]){
    const image=new Image()
    image.fetchPriority='high'
    image.src=url
  }
  if(street)startup.stage='street'
  progress(5)
  // Prepare the full city behind the flight while keeping early input playable.
  function loadSurvey(){
    if(full&&!startup.map){
      startup.map=fetchMap(full,street?1:5,19)
      if(window.zpArrival||device.mobile&&location.hash)void startup.map.then(prepareSurvey).catch(()=>{})
      // launch awaits the same promise below, including failures.
      void startup.map.catch(()=>{})
    }
  }
  if(directStart&&opening){
    // The viewer normally discovers the car only after Three.js has
    // downloaded and parsed. Request it alongside the street and renderer.
    if(device.mobile){preloadCar(tavria);prepareRadio()}
    else{
      const car=document.createElement('link')
      car.rel='preload';car.as='fetch';car.crossOrigin='anonymous';car.href=tavria;car.fetchPriority='high'
      document.head.append(car)
    }
  }
  if(street){
    const input=openingInput()
    // Start the terrain worker alongside Three.js. Snapshot the compressed
    // bytes for the main thread before transferring their buffer.
    const ground=linked?new GroundQueue():undefined
    try{
      const pack=fetchMap(street,5,40).then(bytes=>{
        const city=decodeSurvey(bytes)
        ground?.start(bytes)
        return city
      })
      const [module,city,local]=await Promise.all([import('./firstDrive.ts'),pack,
        ground?import('./aprilDrive.ts'):undefined])
      progress(50)
      await module.firstDrive(city,input,loadSurvey,local&&ground?{...local,ground,walking:!!linked}:undefined)
      played()
      // Let the browser present the controls and service the first input
      // before evaluating the large main module. The survey is in flight.
      if(!document.hidden)await new Promise<void>(resolve=>{
        const timer=setTimeout(resolve,500)
        requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve()}))
      })
    }catch(error){
      ground?.dispose()
      clearPreload()
      input.stop()
      // An unavailable starter must never strand a player on the title.
      console.warn('Loading the full city directly',error)
    }
  }
  if(startup.stage)startup.stage='city'
  loadSurvey()
  await Promise.all([startup.map,import('./main.ts')])
  played()
}

// The next visit loads without waiting for a gesture.
function played(){
  try{localStorage.setItem('zp-played','1')}catch{/* The next visit waits for a gesture again. */}
}
function stored(area:()=>Storage,key:string){
  try{return area().getItem(key)==='1'}catch{return false}
}
// Background tabs and prerendered pages may never be looked at.
function visible(){
  return new Promise<void>(resolve=>{
    if(!document.hidden)return resolve()
    const check=()=>{
      if(document.hidden)return
      document.removeEventListener('visibilitychange',check)
      resolve()
    }
    document.addEventListener('visibilitychange',check)
  })
}
// Scripted events are not trusted and must not count. A mouse moving over the
// page is enough intent to preload; a finger only reports moves after touching.
function gesture(){
  const types=['pointerdown','touchstart','keydown','pointermove'] as const
  return new Promise<void>(resolve=>{
    const listen=(e:Event)=>{
      if(!e.isTrusted||worldMapOpen()||e.target instanceof Element&&e.target.closest('[data-world-map]'))return
      for(const type of types)window.removeEventListener(type,listen,true)
      startup.began=performance.now()
      resolve()
    }
    for(const type of types)window.addEventListener(type,listen,{capture:true,passive:true})
  })
}
async function open(){
  const retry=stored(()=>sessionStorage,'zp-retry')
  if(retry)sessionStorage.removeItem('zp-retry')
  const atOnce=loadsAtOnce({search:location.search,hash:location.hash,webdriver:navigator.webdriver,agent:navigator.userAgent,
    returning:retry||stored(()=>localStorage,'zp-played')})
  if(!atOnce){
    // The embedded flight keeps playing behind the invitation.
    const invite=document.createElement('p')
    invite.id='invite'
    invite.textContent=matchMedia('(hover:hover)').matches?'Натисніть будь-яку клавішу, щоб поїхати':'Торкніться, щоб поїхати'
    document.getElementById('loading')?.append(invite)
    await gesture()
    invite.remove()
  }else if(!location.search.includes('qa'))await visible()
  await launch()
}
open().catch(failed)

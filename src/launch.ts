import './oldSafari.ts'
import {hostedAccounts} from './playerSave.ts'
import {firstVisit,result as transferResult} from './siteBridge.ts'
import {workshop} from './games/creator/web.ts'
import './installPrompt.ts'
import {showLoadingTips} from './loadingTips.ts'
import {addWords,english,tr} from './i18n.ts'
import {registerAssetCache} from './assetCache.ts'
import {leaveReplacedPage} from './replacedPage.ts'
import {askToLoad,reachedCity,reloadLoop} from './autoReload.ts'
import {deferPaint,paintCity} from './startupPaint.ts'
import {inSlices} from './startupWork.ts'
import {GroundQueue} from './groundQueue.ts'
import {device,killed,recovering} from './deviceProfile.ts'
import {watchPage} from './pageKill.ts'
import {cachedMap,preloadCar,clearPreload} from './streamCache.ts'
import {gunzip} from './gunzip.ts'
import {decodeSurvey,prepareSurvey} from './streamSurvey.ts'
import satellite from '../assets/satellite.jpg'
import rooms from '../assets/window_rooms.webp'
import tavria from '../assets/tavria.glb'
import {prepareRadio} from './radio.ts'
import {hasHomeScope} from './homeSave.ts'
import {directStart,openingId} from './menu.ts'
import {townMap} from './towns.ts'
import {startup,progress,mapBytes,failed,openingInput,stillArrival} from './startup.ts'
import {desktopTip} from './landscape.ts'
import {poweredBy} from './poweredBy.ts'
import {loadsAtOnce,robot} from './launchPolicy.ts'
import {openLobby} from './lobby.ts'
import {seasonSpot} from './season.ts'
import {again,readPack} from './retry.ts'
// Counts the visit itself, so it must not wait for the city bundle.
import {telemetry} from './telemetry.ts'
// A visitor may leave before the city loads and sign up later.
import {rememberReferral} from './referral.ts'

// Only English players download the dictionary. Without it the game still starts, in Ukrainian.
const words=english?again(()=>import('./en.ts')).then(m=>addWords(m.default)).catch(()=>{}):undefined

const downloadTimeout=30000

// A full city download can overlap the last frames of the starter street.
function visibleMap(to:number){
  return startup.stage!=='street'||to===40
}
// A phone has no pointer to move before the first tap, so a new player reads the
// first screen while nothing loads. Fetch what every start needs, run nothing.
let early:Promise<Uint8Array<ArrayBuffer>|undefined>|undefined,asked=false
async function preloadCity(){
  const {connection}=navigator as {connection?:{saveData?:boolean;effectiveType?:string}}
  if(!device.mobile||connection?.saveData||/2g/.test(connection?.effectiveType??''))return
  await new Promise(resolve=>setTimeout(resolve,1500))
  await visible()
  const {full:home,code}=document.getElementById('data')?.dataset??{},full=townMap??home
  if(asked||!full)return
  telemetry?.lobby('early')
  early=cachedMap(full,()=>downloadMap(full,5,19)).catch(()=>undefined)
  for(const href of code?.split(' ')??[]){
    const link=document.createElement('link')
    link.rel='modulepreload';link.crossOrigin='';link.href=href
    document.head.append(link)
  }
}
async function fetchMap(url:string,from:number,to:number){
  const download=()=>downloadMap(url,from,to)
  const bytes=(to===19?await early:undefined)??await cachedMap(url,download)
  early=undefined
  if(visibleMap(to))mapBytes()
  progress(to)
  return bytes
}
async function downloadMap(url:string,from:number,to:number){
  let status=0
  async function read(response:Response,bump:()=>void){
    status=response.ok?0:response.status
    if(status)throw Error('Map HTTP '+response.status)
    // Compressed transfer sizes cannot be compared with decoded stream chunks.
    const length=response.headers.has('content-encoding')?0:Number(response.headers.get('content-length'))
    if(!response.body||typeof TransformStream==='undefined')return new Uint8Array(await response.arrayBuffer())
    let loaded=0,lastUpdate=-Infinity
    const stream=response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
      transform(chunk,ctrl){
        bump()
        loaded+=chunk.length
        const now=performance.now()
        if(asked&&visibleMap(to)&&now-lastUpdate>=200){
          mapBytes()
          lastUpdate=now
        }
        if(asked&&length>0)progress(Math.min(to-1,from+Math.floor((to-from)*loaded/length)))
        ctrl.enqueue(chunk)
      }
    }))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  try{
    return await readPack(options=>fetch(url,options),read,downloadTimeout)
  }catch(error){
    telemetry?.asset('map',error instanceof Error&&error.message==='Map timeout'?'timeout':status?'http':'network',undefined,status||undefined)
    throw error
  }
}
async function launch(){
  asked=true
  const {opening,full,links,cover}:DOMStringMap=townMap?{full:townMap}:document.getElementById('data')!.dataset
  if(full)registerAssetCache()
  // Only surveyed place ids start on foot. Curated photos, guided walks
  // and unknown fragments keep the full scene's pose selection.
  const linked=device.mobile&&links&&location.hash&&!new URLSearchParams(location.search).has('qa')
    ?new Map<string,string>(JSON.parse(links)).get(location.hash.slice(1)):undefined
  // The aerial view hands off to the full city on every device. Landing on a
  // starter street zoomed phones into a bare block long before the map loaded.
  // Without the flight and the lobby (a retry with reduced motion) the starter is playable at once.
  const street=linked??(device.mobile&&directStart&&openingId==='april'&&!window.zpArrival&&!hasHomeScope()?opening:undefined)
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
      // The satellite mask is identical across city revisions. Only the
      // renderer needs it, so fetch it alongside the worker's city graph.
      if(cover){
        startup.cover=cachedMap(cover,()=>readPack(options=>fetch(cover,options),async response=>{
          if(!response.ok)throw Error('Cover HTTP '+response.status)
          return new Uint8Array(await response.arrayBuffer())
        },downloadTimeout)).then(async bytes=>new Uint8Array(await (await gunzip(bytes)).arrayBuffer()))
        void startup.cover.catch(()=>{})
      }
      if(window.zpArrival||device.mobile&&location.hash)void startup.map.then(bytes=>{
        prepareSurvey(bytes)
        if(startup.stage!=='street')progress(20)
      }).catch(()=>{})
      // prepareWorld reports failures when the full city takes over.
      void startup.map.catch(()=>{})
    }
  }
  // Importing the scene parses several MB of code and creates materials.
  // Keep the renderer and controls with the street until it hands them over.
  let scene:Promise<typeof import('./main.ts')>|undefined
  async function loadScene(){
    if(street)deferPaint()
    // The scene builds its labels while it loads, so its words come first.
    await words
    const module=await again(()=>import('./main.ts'))
    if(street)await inSlices(paintCity())
    return module
  }
  function prepareCity(){
    loadSurvey()
    return scene??=loadScene()
  }
  if(directStart&&opening){
    // The viewer normally discovers the car only after Three.js has
    // downloaded and parsed. Request it alongside the street and renderer.
    preloadCar(tavria)
    if(device.mobile&&street)prepareRadio()
  }
  if(street){
    const input=openingInput()
    // The small linked district is already built in slices. Reserve the
    // worker download and its world index for the full city.
    const ground=linked?new GroundQueue('local'):undefined
    try{
      const pack=fetchMap(street,5,40).then(decodeSurvey)
      const [module,city,local]=await Promise.all([words?.then(()=>import('./firstDrive.ts'))??import('./firstDrive.ts'),pack,
        ground?import('./aprilDrive.ts'):undefined])
      progress(50)
      await module.firstDrive(city,input,prepareCity,local&&ground?{...local,ground,walking:!!linked}:undefined)
      telemetry?.street()
      played()
      // Present the controls before the full scene takes its first slice.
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
      telemetry?.fault('starter',error)
    }
  }
  if(startup.stage==='street'){startup.stage='city';progress(1)}
  const module=await prepareCity()
  workshop.load=()=>again(()=>import('./games/creator/index.ts'))
  module.startGame()
  played()
}

// The next visit loads without waiting for a gesture.
function played(){
  reachedCity()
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
      if(!e.isTrusted)return
      for(const type of types)window.removeEventListener(type,listen,true)
      startup.began=performance.now()
      resolve()
    }
    for(const type of types)window.addEventListener(type,listen,{capture:true,passive:true})
  })
}
// A first visit downloads about 30 MB. Use the wait to show how to drive.
function showKeys(){
  const track=document.querySelector('body>#loading .loadTrack')
  if(!track)return
  const keys=document.createElement('div')
  keys.id='loadKeys'
  const rows=matchMedia('(hover:hover)').matches
    ?[['W A S D',tr('Їхати')],[tr('Миша'),tr('Озиратися')],['F',tr('Вийти з авто')],['M',tr('Мапа')]]
    :[['',tr('Зліва джойстик: газ і кермо')],['',tr('Справа гальмо й огляд')]]
  keys.innerHTML=rows.map(([caps,what])=>'<span>'+caps.split(' ').filter(Boolean).map(key=>'<kbd>'+key+'</kbd>').join('')+what+'</span>').join('')
  track.append(keys)
}
async function open(){
  if(hostedAccounts){
    try{
      const result=sessionStorage.getItem(transferResult)
      if(result){
        sessionStorage.removeItem(transferResult)
        telemetry?.account(result.startsWith('failed')?'fail':'ok','transfer_misto',result)
      }else if(!robot(navigator.userAgent)&&await firstVisit())return
    }catch{/* Blocked storage must not stop the game. */}
  }
  rememberReferral()
  // A tab that keeps opening by itself and never reaches the city waits for the player.
  if(reloadLoop()){
    telemetry?.fault('reload_loop')
    await words
    await askToLoad()
  }
  // Starts now and is checked before the city loads, so the request overlaps the invitation.
  const replacedPage=leaveReplacedPage()
  if(new URLSearchParams(location.search).has('survey')){
    const full=document.getElementById('data')!.dataset.full
    await words
    const {openSurvey}=await import('./streetSurvey.ts')
    return openSurvey(full?await fetchMap(full,5,60):undefined)
  }
  desktopTip()
  document.querySelector('body>#loading')?.insertAdjacentHTML('beforeend',poweredBy)
  const retry=stored(()=>sessionStorage,'zp-retry')
  telemetry?.boot(recovering,retry)
  if(killed)telemetry?.killed(killed.stage,killed.seconds,killed.sure,recovering)
  if(device.mobile&&!new URLSearchParams(location.search).has('qa'))
    try{watchPage(document,window,localStorage,sessionStorage,()=>document.getElementById('loading')?'loading':'play')}catch{/* Storage can be blocked. */}
  if(retry)sessionStorage.removeItem('zp-retry')
  const atOnce=loadsAtOnce({search:location.search,hash:location.hash,webdriver:navigator.webdriver,agent:navigator.userAgent,
    returning:retry||stored(()=>localStorage,'zp-played')})
  // Everyone who comes to play meets the lobby. Links, checks and robots pass it by.
  // So do friends' invitations, races and a page that opens where the player already stood.
  const query=new URLSearchParams(location.search)
  const asked=stored(()=>sessionStorage,'zp-lobby')
  if(asked)sessionStorage.removeItem('zp-lobby')
  const lobby=directStart&&(!retry||asked)&&!seasonSpot&&!['trial','meet','friend','inspect','town','train'].some(k=>query.has(k))&&
    !navigator.webdriver&&!robot(navigator.userAgent)
  if(lobby){
    stillArrival()
    await words
    startup.lobby=openLobby(()=>{
      if(!stored(()=>localStorage,'zp-played'))showKeys()
      showLoadingTips()
    })
    if(!atOnce){
      telemetry?.loading('invite',0)
      void preloadCity()
      await gesture()
      telemetry?.loading('accepted',0,startup.began)
    }else await visible()
  }else if(!atOnce){
    // The aerial poster drifts behind the invitation.
    const invite=document.createElement('p')
    invite.id='invite'
    const friend=query.has('friend')?tr('Друг чекає на вас у місті.')+' ':''
    invite.textContent=friend+(matchMedia('(hover:hover)').matches?tr('Натисніть будь-яку клавішу, щоб поїхати'):tr('Торкніться, щоб поїхати'))
    document.getElementById('loading')?.append(invite)
    telemetry?.loading('invite',0)
    await gesture()
    telemetry?.loading('accepted',0,startup.began)
    invite.remove()
    showKeys()
  }else if(!location.search.includes('qa'))await visible()
  if(!lobby)showLoadingTips()
  await replacedPage
  await launch()
}
open().catch(error=>{telemetry?.fault('launch',error);failed(error)})

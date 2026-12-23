import type {streetRenderer} from './streetRenderer.ts'
import type {Player} from './motion.ts'
import type {Thumb} from './joystick.ts'

type DriveStart={shared?:ReturnType<typeof streetRenderer>;player:Player;thumb:Thumb;keys:Set<string>;held:Map<number,string>;stop:()=>void;finish:()=>void}
// Loading time counts from the gesture that asked for the city, or from navigation.
export const startup:{stage?:'street'|'city';drive?:DriveStart;map?:Promise<Uint8Array<ArrayBuffer>>;began:number}={began:0}
// Track two independent milestones: a drivable street, then the full city.
// Asset completion and scene preparation have fixed weights, never a timer.
let previous=-1,stage:typeof startup.stage
let stalledTimer:number|undefined

function loadingMeter(){
  return document.getElementById('cityProgress')??document.querySelector<HTMLElement>('#loading .loadTrack')
}

function retryButton(){
  const retry=document.createElement('button')
  retry.textContent='Повторити'
  retry.onclick=()=>{
    try{sessionStorage.setItem('zp-retry','1')}catch{/* The reload asks for a gesture. */}
    location.reload()
  }
  return retry
}

function showStalledLoading(){
  const meter=loadingMeter()
  if(!meter)return
  const warning=document.createElement('div')
  warning.id='loadingWarning'
  warning.append('Завантаження триває довше, ніж зазвичай.',retryButton())
  meter.append(warning)
}

function showCityProgress(meter:HTMLElement){
  if(stage==='city')meter.textContent='Завантаження міста '+previous+'%'
}

export function progress(n:number){
  if(stage!==startup.stage){stage=startup.stage;previous=-1}
  if(n<=previous)return
  previous=n
  clearTimeout(stalledTimer)
  document.getElementById('loadingWarning')?.remove()
  // Street readiness is followed by a new set of milestones for mobile.
  // A completed city can spend time in the optional satellite map.
  if(n<100||stage==='street')stalledTimer=window.setTimeout(showStalledLoading,60000)
  window.zpArrival?.progress(n)
  const label=document.querySelector('.loadTrack span')
  if(label){
    label.textContent=n+'%'
    document.getElementById('loading')?.style.setProperty('--progress',n+'%')
  }else{
    const city=document.getElementById('cityProgress')
    if(city)showCityProgress(city)
  }
}

declare global{
  interface Window{
    zpArrival?:{canSkip?:boolean;progress:(n:number)=>void;ready:()=>Promise<void>;skip:()=>void;dispose:()=>void}
  }
}

// Both the flight and the descent camera receive input during GPU warmup.
export function canSkipArrival(){
  return !window.zpArrival||window.zpArrival.canSkip===true
}

// Listen while the starter downloads so holding the accelerator on the
// very first visible frames also works across both controller swaps.
export function openingInput(){
  const controller=new AbortController(),{signal}=controller
  const keys=new Set<string>()
  let skipped=false
  const skip=()=>{if(canSkipArrival()){skipped=true;window.zpArrival?.skip()}}
  const exploring=(e:Event)=>!!(e.target as Element|null)?.closest?.('[data-world-map],#worldMap')
  window.addEventListener('pointerdown',e=>{if(!exploring(e)&&canSkipArrival())skip()},{signal})
  window.addEventListener('keydown',e=>{
    if(!exploring(e)&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^(Key[WASDQ]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right))$/.test(e.code)){
      keys.add(e.code)
      skip()
    }
  },{signal})
  window.addEventListener('keyup',e=>keys.delete(e.code),{signal})
  window.addEventListener('blur',()=>keys.clear(),{signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear()},{signal})
  return {keys,get skipped(){return skipped},stop:()=>controller.abort()}
}

export async function land(){
  const preview=window.zpArrival
  if(!preview)return
  const map=()=>document.querySelector<HTMLDialogElement>('#worldMap[open]')
  const waitForMap=(dialog:HTMLDialogElement)=>new Promise<void>(resolve=>{
    dialog.addEventListener('close',()=>resolve(),{once:true})
  })
  for(let dialog=map();dialog;dialog=map())await waitForMap(dialog)
  preview.canSkip=true
  const input=openingInput()
  let timer:number|undefined
  try{
    await Promise.race([preview.ready(),new Promise<void>(resolve=>{timer=window.setTimeout(resolve,2800)})])
  }catch(error){console.warn('Aerial view unavailable',error)}
  finally{clearTimeout(timer);input.stop()}
  for(let dialog=map();dialog;dialog=map())await waitForMap(dialog)
}

export function failed(error:unknown){
  clearTimeout(stalledTimer)
  window.zpArrival?.dispose()
  window.zpArrival=undefined
  const loading=loadingMeter()
  if(loading){
    loading.style.animation='none'
    loading.replaceChildren('Не вдалося завантажити місто. ',retryButton())
  }
  console.error(error)
}

import type {streetRenderer} from './streetRenderer.ts'
import type {Player} from './motion.ts'
import type {Thumb} from './joystick.ts'

type DriveStart={shared?:ReturnType<typeof streetRenderer>;player:Player;thumb:Thumb;keys:Set<string>;held:Map<number,string>;stop:()=>void;finish:()=>void}
// Loading time counts from the gesture that asked for the city, or from navigation.
export const startup:{stage?:'street'|'city';drive?:DriveStart;map?:Promise<Uint8Array<ArrayBuffer>>;began:number}={began:0}
// Track two independent milestones: a drivable street, then the full city.
// Asset completion and scene preparation have fixed weights, never a timer.
let previous=-1,stage:typeof startup.stage
function loadingStep(n:number){
  if(stage==='street')return n<75?'Завантажуємо стартову вулицю…':'Готуємо машину…'
  if(n<20)return 'Завантажуємо карту міста…'
  if(n<30)return 'Обробляємо карту…'
  if(n<75)return 'Завантажуємо моделі й текстури…'
  if(n<95)return 'Будуємо вулиці й будинки…'
  return n<100?'Готуємо перший кадр…':'Місто готове'
}

// Use one scale across the flight and the drive, including a mid-load skip.
function percentage(n:number){
  if(stage==='street')return Math.floor(n*.2)
  if(stage==='city')return 20+Math.floor(n*.8)
  return n
}

export function showCityProgress(meter:HTMLElement){
  if(stage==='city')meter.textContent='Завантаження міста '+percentage(previous)+'%'
}

export function progress(n:number){
  if(stage!==startup.stage){stage=startup.stage;previous=-1}
  if(n<=previous)return
  previous=n
  const label=document.querySelector('.loadTrack span')
  if(label){
    const step=document.querySelector('.loadTrack small')
    const text=loadingStep(n)
    if(step&&step.textContent!==text)step.textContent=text
    // The first street accounts for 20%. Keep the rest for the survey,
    // model uploads, shader warmup and the first full frames.
    n=percentage(n)
    label.textContent=n+'%'
    label.parentElement?.classList.toggle('complete',n===100)
    document.getElementById('loading')?.style.setProperty('--progress',n+'%')
  }else{
    const city=document.getElementById('cityProgress')
    if(city)showCityProgress(city)
  }
}

declare global{
  interface Window{
    zpArrival?:{canSkip?:boolean;ready:()=>Promise<void>;skip:()=>void;dispose:()=>void}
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
  const skip=()=>{skipped=true;window.zpArrival?.skip()}
  window.addEventListener('pointerdown',()=>{if(canSkipArrival())skip()},{signal})
  window.addEventListener('keydown',e=>{
    if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^(Key[WASDQ]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right))$/.test(e.code)){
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
  preview.canSkip=true
  const input=openingInput()
  let timer:number|undefined
  try{
    await Promise.race([preview.ready(),new Promise<void>(resolve=>{timer=window.setTimeout(resolve,26500)})])
  }catch(error){console.warn('Aerial view unavailable',error)}
  finally{clearTimeout(timer);input.stop()}
}

export function failed(error:Error){
  window.zpArrival?.dispose()
  window.zpArrival=undefined
  const loading=document.getElementById('cityProgress')??document.getElementById('loading')
  if(loading){
    loading.style.animation='none'
    loading.textContent='Не вдалося завантажити місто. '
    const retry=document.createElement('button')
    retry.textContent='Повторити'
    retry.onclick=()=>{
      try{sessionStorage.setItem('zp-retry','1')}catch{/* The reload asks for a gesture. */}
      location.reload()
    }
    loading.append(retry)
  }
  console.error(error)
}

import type {KeyboardDrive} from './keyboardDrive.ts'
import type {arrivalCamera} from './arrivalCamera.ts'
import type {streetRenderer} from './streetRenderer.ts'
import type {Player} from './motion.ts'
import type {Thumb} from './joystick.ts'
import {telemetry} from './telemetry.ts'

type DriveStart={shot:ReturnType<typeof arrivalCamera>;shared?:ReturnType<typeof streetRenderer>;player:Player;thumb:Thumb;timing:KeyboardDrive;keys:Set<string>;held:Map<number,string>;stop:()=>void;finish:()=>void}
// Loading time counts from the gesture that asked for the city, or from navigation.
export const startup:{
  stage?:'street'|'city'
  drive?:DriveStart
  cover?:Promise<Uint8Array>
  map?:Promise<Uint8Array<ArrayBuffer>>
  prepared?:ReturnType<typeof import('./startupWorld.ts').prepareWorld>
  began:number
}={began:0}
// Track two independent milestones: a drivable street, then the full city.
// Asset completion and scene preparation have fixed weights, never a timer.
let previous=-1,stage:typeof startup.stage
let stalledTimer:number|undefined

function loadingMeter(){
  return document.getElementById('cityProgress')??document.querySelector<HTMLElement>('#loading .loadTrack')
}

function reload(){
  try{sessionStorage.setItem('zp-retry','1')}catch{/* The reload asks for a gesture. */}
  location.reload()
}

// A page left open during a release asks for files that no longer exist. The
// new page has them. Only once in ten minutes, so a real fault still shows.
function reloadOnce(){
  if(location.search.includes('qa'))return false
  try{
    if(Date.now()-Number(sessionStorage.getItem('zp-reload'))<600000)return false
    sessionStorage.setItem('zp-reload',String(Date.now()))
  }catch{return false}
  reload()
  return true
}

function retryButton(){
  const retry=document.createElement('button')
  retry.textContent='Повторити'
  retry.onclick=()=>{
    telemetry?.fault('retry',previous)
    reload()
  }
  return retry
}

function showStalledLoading(){
  const meter=loadingMeter()
  if(!meter)return
  telemetry?.fault('stalled',previous)
  const warning=document.createElement('div')
  warning.id='loadingWarning'
  warning.append('Завантаження триває довше, ніж зазвичай.',retryButton())
  meter.append(warning)
}

function showCityProgress(meter:HTMLElement){
  if(stage==='city')meter.textContent='Завантаження міста '+previous+'%'
}

// Each milestone describes the work still ahead, including cached starts.
function loadingDetail(n:number){
  if(n===100)return 'Готово!'
  if(stage==='street'){
    if(n<40)return 'Завантажуємо мапу району'
    if(n<75)return 'Готуємо стартову вулицю'
    if(n<90)return 'Додаємо авто й деталі вулиці'
  }else{
    if(n<19)return 'Завантажуємо мапу Запоріжжя'
    if(n<30)return 'Обробляємо дані мапи'
    if(n<70)return 'Готуємо моделі й текстури'
    if(n<85)return 'Будуємо вулиці й будинки'
    if(n<92)return 'Налаштовуємо освітлення'
  }
  return 'Малюємо перші кадри'
}

export function progress(n:number){
  if(stage!==startup.stage){stage=startup.stage;previous=-1}
  if(n<=previous)return
  previous=n
  telemetry?.loading(stage??'city',n,startup.began)
  clearTimeout(stalledTimer)
  document.getElementById('loadingWarning')?.remove()
  // Street readiness is followed by a new set of milestones for mobile.
  if(n<100||stage==='street')stalledTimer=window.setTimeout(showStalledLoading,60000)
  window.zpArrival?.progress(n)
  const label=document.querySelector('.loadTrack span')
  if(label){
    label.textContent=n+'%'
    const detail=document.querySelector('.loadTrack small')
    const message=loadingDetail(n)
    if(detail&&detail.textContent!==message)detail.textContent=message
    document.getElementById('loading')?.style.setProperty('--progress',n+'%')
  }else{
    const city=document.getElementById('cityProgress')
    if(city)showCityProgress(city)
  }
}

declare global{
  interface Window{
    zpArrival?:{canSkip?:boolean;progress:(n:number)=>void;ready:(street:boolean)=>Promise<void>;skip:()=>void;dispose:()=>void}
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
  let timing:KeyboardDrive|undefined
  let skipped=false
  const skip=()=>{if(canSkipArrival()){skipped=true;window.zpArrival?.skip()}}
  window.addEventListener('pointerdown',()=>{if(canSkipArrival())skip()},{signal})
  window.addEventListener('keydown',e=>{
    if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^(Key[WASDQ]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right))$/.test(e.code)){
      timing?.change(keys,e,true)
      keys.add(e.code)
      skip()
    }
  },{signal})
  const clear=()=>{keys.clear();timing?.clear()}
  window.addEventListener('keyup',e=>{timing?.change(keys,e,false);keys.delete(e.code)},{signal})
  window.addEventListener('blur',clear,{signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()},{signal})
  return {keys,track:(input:KeyboardDrive)=>{timing=input},get skipped(){return skipped},stop:()=>controller.abort()}
}

export async function land(){
  const preview=window.zpArrival
  if(!preview)return
  preview.canSkip=true
  const input=openingInput()
  let timer:number|undefined
  try{
    await Promise.race([preview.ready(startup.stage==='street'),new Promise<void>(resolve=>{timer=window.setTimeout(resolve,2800)})])
  }catch(error){console.warn('Aerial view unavailable',error)}
  finally{clearTimeout(timer);input.stop()}
}

export function failed(error:unknown,message?:string){
  clearTimeout(stalledTimer)
  // A message names a cause that a new page would only meet again.
  // Never under a player already driving the starter street.
  const playing=document.getElementById('cityProgress')
  if(!message&&!playing&&/^https?:$/.test(location.protocol)&&reloadOnce())return
  window.zpArrival?.dispose()
  window.zpArrival=undefined
  const loading=loadingMeter()
  if(loading){
    loading.style.animation='none'
    loading.replaceChildren(message??'Не вдалося завантажити місто. ',retryButton())
  }
  console.error(error)
}

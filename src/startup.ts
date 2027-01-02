import {tr} from './i18n.ts'
import type {KeyboardDrive} from './keyboardDrive.ts'
import type {arrivalCamera} from './arrivalCamera.ts'
import type {streetRenderer} from './streetRenderer.ts'
import type {Player} from './motion.ts'
import type {Thumb} from './joystick.ts'
import {telemetry} from './telemetry.ts'
import {mayReload,reopen} from './autoReload.ts'

type DriveStart={cars:()=>import('./traffic.ts').Motorist[];shot:ReturnType<typeof arrivalCamera>;shared?:ReturnType<typeof streetRenderer>;player:Player;thumb:Thumb;timing:KeyboardDrive;keys:Set<string>;held:Map<number,string>;stop:()=>void;finish:()=>void}
// Loading time counts from the gesture that asked for the city, or from navigation.
export const startup:{
  stage?:'street'|'city'
  drive?:DriveStart
  cover?:Promise<Uint8Array>
  map?:Promise<Uint8Array<ArrayBuffer>>
  prepared?:ReturnType<typeof import('./startupWorld.ts').prepareWorld>
  began:number
  lobby?:import('./lobby.ts').Lobby
}={began:0}
// Track two independent milestones: a drivable street, then the full city.
// Asset completion and scene preparation have fixed weights, never a timer.
let previous=-1,shown=-1,stage:typeof startup.stage
let returning:AbortController|undefined
// The error is on screen. Files that still arrive must not put the slow-loading note under it.
let ended=false
let hintTimer:number|undefined,slowTimer:number|undefined,stalledTimer:number|undefined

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
  if(location.search.includes('qa')||!mayReload())return false
  try{sessionStorage.setItem('zp-retry','1')}catch{/* The reload asks for a gesture. */}
  reopen()
  return true
}

function retryButton(){
  const retry=document.createElement('button')
  retry.textContent=tr('Повторити')
  retry.onclick=()=>{
    telemetry?.fault('retry',previous)
    reload()
  }
  return retry
}

function showStalledLoading(){
  const meter=loadingMeter()
  // A lost picture has its own note and button over the loading screen.
  if(!meter||document.getElementById('lost'))return
  // A hidden page draws nothing. Count the minute again once the player is back.
  if(document.hidden){
    returning=new AbortController()
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)watchWait()},{signal:returning.signal})
    return
  }
  // Statistics hear about every stuck load. A player still choosing in the lobby waits
  // for nothing yet and sees the warning at the last button, if nothing has moved by then.
  telemetry?.fault('stalled',previous)
  const lobby=startup.lobby
  if(!lobby){warnStalled(meter);return}
  const wait=returning=new AbortController()
  void lobby.ready.then(()=>{if(!wait.signal.aborted)warnStalled(meter)})
}

function warnStalled(meter:HTMLElement){
  if(document.getElementById('lost'))return
  const warning=document.createElement('div')
  warning.id='loadingWarning'
  document.getElementById('loadingHint')?.remove()
  // Everything is downloaded by the first frames, so do not blame the network.
  warning.append(stage!=='street'&&previous>=drawing?
    tr('Підготовка графіки триває довше, ніж зазвичай. Залиште сторінку відкритою або спробуйте ще раз.'):
    tr('Завантаження триває довше, ніж зазвичай. Перевірте з’єднання або спробуйте ще раз.'),retryButton())
  meter.append(warning)
}

function showCityProgress(meter:HTMLElement){
  if(stage==='city')meter.textContent=tr('Завантаження міста ')+shown+'%'
}

const drawing=92
const citySteps=[
  [0,tr('Завантажуємо мапу Запоріжжя')],
  [30,tr('Готуємо моделі й текстури')],
  [70,tr('Будуємо вулиці й будинки')],
  [85,tr('Налаштовуємо освітлення')],
  [drawing,tr('Малюємо перші кадри')]
] as const
const streetSteps=[
  [0,tr('Завантажуємо мапу району')],
  [40,tr('Готуємо стартову вулицю')],
  [75,tr('Додаємо деталі вулиці')],
  [90,tr('Малюємо перші кадри')]
] as const

function showStep(meter:Element,n:number){
  const steps=stage==='street'?streetSteps:citySteps
  const index=steps.filter(([start])=>n>=start).length-1
  const detail=meter.querySelector('small')
  const message=n===100?tr('Готово!'):stage!=='street'&&n>=19&&n<30?tr('Обробляємо дані мапи'):steps[index][1]
  if(detail&&detail.textContent!==message)detail.textContent=message
}

function clearWait(){
  clearTimeout(hintTimer)
  clearTimeout(slowTimer)
  clearTimeout(stalledTimer)
  returning?.abort()
  document.getElementById('loadingHint')?.remove()
  document.getElementById('loadingWarning')?.remove()
}

function hint(message:string){
  const meter=document.querySelector('body>#loading .loadTrack')
  if(!meter)return
  const note=document.getElementById('loadingHint')??document.createElement('div')
  note.id='loadingHint'
  note.textContent=message
  if(!note.parentNode)meter.append(note)
}

function watchWait(){
  clearWait()
  if(ended)return
  if(previous<100&&document.querySelector('body>#loading .loadTrack')){
    hintTimer=window.setTimeout(()=>hint(tr('Перший запуск може тривати довше.')),10000)
    slowTimer=window.setTimeout(()=>{
      const downloading=previous<(stage==='street'?40:19)
      hint(downloading?tr('Чекаємо на дані мапи. Перевірте з’єднання.'):
        previous>=85?tr('Підготовка графіки може зайняти кілька хвилин.'):tr('Гра обробляє дані міста. Залиште вкладку відкритою.'))
    },20000)
  }
  if(previous<100||stage==='street')stalledTimer=window.setTimeout(showStalledLoading,60000)
}

// The game waits for the player's choice in the lobby. Nothing is slow then.
export async function chosen<T>(choice:Promise<T>){
  clearWait()
  telemetry?.choosing(true)
  const result=await choice
  telemetry?.choosing(false)
  watchWait()
  return result
}

// A small chunk is activity even when it does not move the whole percentage.
export function mapBytes(){
  if(document.querySelector('.loadTrack small'))watchWait()
}

// n is the step statistics count time under. The screen may show a finer value
// within the step, and never goes back.
export function progress(n:number,screen=n){
  if(stage!==startup.stage){
    stage=startup.stage;previous=shown=-1
  }
  if(n>previous){
    previous=n
    telemetry?.loading(stage??'city',n,startup.began)
    watchWait()
  }
  if(screen<=shown)return
  shown=screen
  window.zpArrival?.progress(screen)
  const label=document.querySelector('.loadTrack span')
  if(label){
    label.textContent=screen+'%'
    showStep(label.parentElement!,screen)
    document.getElementById('loading')?.style.setProperty('--progress',screen+'%')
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

// Less motion leaves out the flight. Behind the lobby the whole city still
// loads and opens by the same steps, without the starter street of phones.
export function stillArrival(){
  window.zpArrival??={progress(){},ready:async()=>{},skip(){},dispose(){}}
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
  clearWait()
  // A message names a cause that a new page would only meet again.
  // Never under a player already driving the starter street.
  const playing=document.getElementById('cityProgress')
  if(!message&&!playing&&/^https?:$/.test(location.protocol)&&reloadOnce())return
  ended=true
  window.zpArrival?.dispose()
  window.zpArrival=undefined
  const loading=loadingMeter()
  if(loading){
    loading.style.animation='none'
    loading.replaceChildren(message??tr('Не вдалося завантажити місто. Перевірте з’єднання й спробуйте ще раз. '),retryButton())
  }
  console.error(error)
}

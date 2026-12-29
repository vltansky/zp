import type {KeyboardDrive} from './keyboardDrive.ts'
import type {arrivalCamera} from './arrivalCamera.ts'
import type {streetRenderer} from './streetRenderer.ts'
import type {Player} from './motion.ts'
import type {Thumb} from './joystick.ts'
import {icon} from './controlIcons.ts'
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
  document.getElementById('loadingHint')?.remove()
  warning.append('Завантаження триває довше, ніж зазвичай. Перевірте з’єднання або спробуйте ще раз.',retryButton())
  meter.append(warning)
}

function showCityProgress(meter:HTMLElement){
  if(stage==='city')meter.textContent='Завантаження міста '+previous+'%'
}

const citySteps=[
  [0,'Мапа','map','Завантажуємо мапу Запоріжжя'],
  [30,'Моделі','cube','Готуємо моделі й текстури'],
  [70,'Місто','blocks','Будуємо вулиці й будинки'],
  [85,'Світло','sun','Налаштовуємо освітлення'],
  [92,'Старт','play','Малюємо перші кадри']
] as const
const streetSteps=[
  [0,'Мапа','map','Завантажуємо мапу району'],
  [40,'Вулиця','blocks','Готуємо стартову вулицю'],
  [75,'Деталі','cube','Додаємо деталі вулиці'],
  [90,'Старт','play','Малюємо перші кадри']
] as const

function showSteps(meter:Element,n:number){
  const steps=stage==='street'?streetSteps:citySteps
  const index=n===100?steps.length:steps.filter(([start])=>n>=start).length-1
  const detail=meter.querySelector('small')
  const message=n===100?'Готово!':stage!=='street'&&n>=19&&n<30?'Обробляємо дані мапи':steps[index][3]
  if(detail&&detail.textContent!==message)detail.textContent=message
  if(!meter.matches('body>#loading .loadTrack'))return
  let list=meter.querySelector('ol')
  if(!list){
    list=document.createElement('ol')
    list.setAttribute('aria-hidden','true')
    meter.append(list)
  }
  const key=steps.length+'-'+index
  if(list.dataset.step===key)return
  list.dataset.step=key
  list.replaceChildren(...steps.map(([,name,pic],i)=>{
    const item=document.createElement('li')
    item.className=i<index?'done':i===index?'active':''
    item.innerHTML=icon(i<index?'check':pic)
    item.append(name)
    return item
  }))
}

function showStat(text:string){
  const list=document.querySelector('.loadTrack ol')
  if(!list)return
  let stat=document.getElementById('loadingStat')
  if(!stat){
    stat=document.createElement('div')
    stat.id='loadingStat'
    stat.setAttribute('aria-live','off')
    list.after(stat)
  }
  if(stat.textContent!==text)stat.textContent=text
}

export function mapStats(map:{buildings:unknown[];roads:unknown[]}){
  showStat('Будівель '+map.buildings.length.toLocaleString('uk-UA')+' · Ділянок доріг '+map.roads.length.toLocaleString('uk-UA'))
}

function clearWait(){
  clearTimeout(hintTimer)
  clearTimeout(slowTimer)
  clearTimeout(stalledTimer)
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
  if(previous<100&&document.querySelector('body>#loading .loadTrack')){
    hintTimer=window.setTimeout(()=>hint('Перший запуск може тривати довше.'),10000)
    slowTimer=window.setTimeout(()=>{
      const downloading=previous<(stage==='street'?40:19)
      hint(downloading?'Чекаємо на дані мапи. Перевірте з’єднання.':
        previous>=85?'Підготовка графіки може зайняти кілька хвилин.':'Гра обробляє дані міста. Залиште вкладку відкритою.')
    },20000)
  }
  if(previous<100||stage==='street')stalledTimer=window.setTimeout(showStalledLoading,60000)
}

// A small chunk is activity even when it does not move the whole percentage.
export function mapBytes(loaded:number,total?:number){
  if(!document.querySelector('.loadTrack small'))return
  watchWait()
  const size=(bytes:number)=>bytes<1000?bytes+' Б':bytes<1e6?Math.floor(bytes/1000)+' КБ':
    (bytes/1e6).toFixed(1).replace('.',',')+' МБ'
  showStat('Мапа · '+size(loaded)+(total?' з '+size(total):''))
}

export function progress(n:number){
  if(stage!==startup.stage){
    stage=startup.stage;previous=-1
    document.getElementById('loadingStat')?.remove()
  }
  if(n<=previous)return
  previous=n
  telemetry?.loading(stage??'city',n,startup.began)
  watchWait()
  window.zpArrival?.progress(n)
  const label=document.querySelector('.loadTrack span')
  if(label){
    label.textContent=n+'%'
    showSteps(label.parentElement!,n)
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
  clearWait()
  // A message names a cause that a new page would only meet again.
  // Never under a player already driving the starter street.
  const playing=document.getElementById('cityProgress')
  if(!message&&!playing&&/^https?:$/.test(location.protocol)&&reloadOnce())return
  window.zpArrival?.dispose()
  window.zpArrival=undefined
  const loading=loadingMeter()
  if(loading){
    loading.style.animation='none'
    loading.replaceChildren(message??'Не вдалося завантажити місто. Перевірте з’єднання й спробуйте ще раз. ',retryButton())
  }
  console.error(error)
}

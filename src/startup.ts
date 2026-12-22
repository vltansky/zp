import type {Player} from './motion.ts'
import type {Thumb} from './joystick.ts'

type DriveStart={player:Player;thumb:Thumb;keys:Set<string>;held:Map<number,string>;stop:()=>void;finish:()=>void}
export const startup:{drive?:DriveStart;map?:Promise<Uint8Array<ArrayBuffer>>}={}
// Track two independent milestones: a drivable street, then the full city.
// Asset completion and scene preparation have fixed weights, never a timer.
let previous=-1,stage=false
export function progress(n:number){
  if(stage!==!!startup.drive){stage=!!startup.drive;previous=-1}
  if(n<=previous)return
  previous=n
  const label=startup.drive?null:document.querySelector('.loadTrack span')
  if(label){
    label.textContent=n+'%'
    document.getElementById('loading')?.style.setProperty('--progress',n+'%')
  }else{
    const city=document.getElementById('cityProgress')
    if(city)city.textContent='Місто '+n+'%'
  }
}

declare global{
  interface Window{
    zpArrival?:{ready:()=>Promise<void>;skip:()=>void;dispose:()=>void}
  }
}

// Listen while the starter downloads so holding the accelerator on the
// very first visible frames also works across both controller swaps.
export function openingInput(){
  const controller=new AbortController(),{signal}=controller
  const keys=new Set<string>()
  let skipped=false
  const skip=()=>{skipped=true;window.zpArrival?.skip()}
  window.addEventListener('pointerdown',skip,{signal})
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
  let timer:number|undefined
  try{
    await Promise.race([preview.ready(),new Promise<void>(resolve=>{timer=window.setTimeout(resolve,5500)})])
  }catch(error){console.warn('Aerial view unavailable',error)}
  finally{clearTimeout(timer)}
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
    retry.onclick=()=>location.reload()
    loading.append(retry)
  }
  console.error(error)
}

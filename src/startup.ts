import type {Player} from './motion.ts'
import type {Thumb} from './joystick.ts'

type DriveStart={player:Player;thumb:Thumb;held:Map<number,string>;stop:()=>void;finish:()=>void}
export const startup:{drive?:DriveStart;map?:Promise<Uint8Array<ArrayBuffer>>}={}
// Track two independent milestones: a drivable street, then the full city.
// Asset completion and scene preparation have fixed weights, never a timer.
let previous=-1,stage=false
export function progress(n:number){
  if(stage!==!!startup.drive){stage=!!startup.drive;previous=-1}
  if(n<=previous)return
  previous=n
  const label=document.querySelector('.loadTrack span')
  if(label){
    label.textContent=n+'%'
    document.getElementById('loading')?.style.setProperty('--progress',n+'%')
  }else{
    const city=document.getElementById('cityProgress')
    if(city)city.textContent='Місто '+n+'%'
  }
}

export function failed(error:Error){
  const loading=document.getElementById('loading')??document.getElementById('cityProgress')
  if(loading){
    loading.textContent='Не вдалося завантажити місто. '
    const retry=document.createElement('button')
    retry.textContent='Повторити'
    retry.onclick=()=>location.reload()
    loading.append(retry)
  }
  console.error(error)
}

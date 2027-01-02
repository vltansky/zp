import {device} from './deviceProfile.ts'
import {telemetry} from './telemetry.ts'
import TimerWorker from './hiddenLoadWorker.ts?worker&inline'

// A hidden tab gets no animation callbacks and its timers run once a second,
// later once a minute. The city therefore stopped at its first frame until the
// player came back. A worker keeps its own timers and drives those frames.
// Computers only: a phone suspends a hidden page anyway, and drawing there
// risks the lost graphics that send a player back to the start.
const waiting=new Map<number,()=>void>()
let worker:Worker|undefined,broken=false,last=0

function start(){
  if(worker||broken)return
  const fail=()=>{
    broken=true
    worker?.terminate()
    worker=undefined
    for(const id of [...waiting.keys()])setTimeout(run,0,id)
  }
  try{
    worker=new TimerWorker()
    worker.onmessage=e=>run(e.data)
    worker.addEventListener('error',fail,{once:true})
  }catch{fail()}
}
function run(id:number){
  const then=waiting.get(id)
  waiting.delete(id)
  then?.()
}

/** A timer for loading that a hidden tab does not slow down. */
export function loadingTimer(then:()=>void,ms:number){
  if(device.mobile||!document.hidden){setTimeout(then,ms);return}
  start()
  const id=++last
  waiting.set(id,then)
  if(worker)worker.postMessage([id,ms])
  else setTimeout(run,ms,id)
}

/** The next frame of the loading city, also while the tab is hidden. The last
 * one opens the city, so it waits until the player can see it. */
export function loadingFrame(draw:(now:number)=>void,last=false){
  if(last&&document.hidden)telemetry?.lobby('hidden')
  if(last||device.mobile){requestAnimationFrame(draw);return}
  let drawn=false
  const once=(now:number)=>{
    if(drawn)return
    drawn=true
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange',hide)
    draw(now)
  }
  const hide=()=>{if(document.hidden)loadingTimer(()=>once(performance.now()),16)}
  const frame=requestAnimationFrame(once)
  document.addEventListener('visibilitychange',hide)
  hide()
}

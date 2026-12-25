import HeartbeatWorker from './heartbeatWorker.ts?worker&inline'

// Browsers slow a hidden page's timers to one run a minute, longer than the
// relay's 30 s limit, so a background tab was dropped and rejoined endlessly.
// A worker keeps its own timers. Without one, the page's timer still serves a visible tab.
export function heartbeat(beat:()=>void){
  const fallback=()=>{setInterval(beat,10000)}
  try{
    const worker=new HeartbeatWorker()
    worker.onmessage=beat
    worker.addEventListener('error',()=>{worker.terminate();fallback()},{once:true})
  }catch{fallback()}
}

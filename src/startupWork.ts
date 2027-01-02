// Boosted scheduler.yield continuations can run ahead of animation callbacks
// for 100 ms in Chrome. Queue each slice below input and rendering instead.
type TaskQueue={postTask:(run:()=>void,options:{priority:'background';signal:AbortSignal})=>Promise<void>}
export function resumeLater():Promise<void>{
  const scheduler=(globalThis as {scheduler?:TaskQueue}).scheduler
  if(!scheduler?.postTask)return new Promise(resolve=>{
    if(typeof document==='undefined'||!document.hidden){setTimeout(resolve,0);return}
    // Older Safari: a hidden tab runs one timer a second, and the city takes
    // hundreds of slices. Messages keep their pace, and no frame waits there.
    const {port1,port2}=new MessageChannel()
    port1.onmessage=()=>{port1.close();resolve()}
    port2.postMessage(0)
  })
  // Continuous slow frames can starve background work for minutes. Give
  // rendering two 60 Hz frames, then resume a single slice via a normal
  // timer. Cancel its queued task rather than accumulating stale callbacks.
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),34)
  return scheduler.postTask(()=>{},{priority:'background',signal:controller.signal})
    .catch(error=>{if(!controller.signal.aborted)throw error})
    .finally(()=>clearTimeout(timer))
}

export function finish<T>(steps:Generator<void,T>){
  let step
  while(!(step=steps.next()).done);
  return step.value
}

// One share of `ms` within a frame, at least one step. True once it is done.
export function runFor(steps:Generator<void,unknown>,ms:number){
  const end=performance.now()+ms
  do if(steps.next().done)return true
  while(performance.now()<end)
  return false
}

// Indexing the playable world is on the critical path. Give input and
// animation a turn between batches without waiting for an idle period
// after every batch. Use a normal task, not a boosted continuation.
function nextBatch(){
  const scheduler=(globalThis as {scheduler?:{postTask:(run:()=>void)=>Promise<void>}}).scheduler
  return scheduler?scheduler.postTask(()=>{}):new Promise<void>(resolve=>setTimeout(resolve,0))
}

export async function inSlices<T>(steps:Generator<void,T>,critical=false){
  for(;;){
    const end=performance.now()+(critical?8:4)
    do{
      const step=steps.next()
      if(step.done)return step.value
    }while(performance.now()<end)
    await (critical?nextBatch():resumeLater())
  }
}

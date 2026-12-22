// Boosted scheduler.yield continuations can run ahead of animation callbacks
// for 100 ms in Chrome. Queue each slice below input and rendering instead.
type TaskQueue={postTask:(run:()=>void,options:{priority:'background'})=>Promise<void>}
export function resumeLater():Promise<void>{
  const scheduler=(globalThis as {scheduler?:TaskQueue}).scheduler
  return scheduler?.postTask?.(()=>{},{priority:'background'})??new Promise(resolve=>setTimeout(resolve,0))
}

export function finish<T>(steps:Generator<void,T>){
  let step
  while(!(step=steps.next()).done);
  return step.value
}

export async function inSlices<T>(steps:Generator<void,T>){
  for(;;){
    const end=performance.now()+4
    do{
      const step=steps.next()
      if(step.done)return step.value
    }while(performance.now()<end)
    await resumeLater()
  }
}

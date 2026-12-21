// A promise microtask alone would keep input and animation callbacks waiting.
export function resumeLater():Promise<void>{
  const scheduler=(globalThis as {scheduler?:{yield?:()=>Promise<void>}}).scheduler
  return scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0))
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

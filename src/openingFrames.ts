import {completeWarmup} from './warmScene.ts'

// Draw submission can precede visible pixels by several seconds on
// a busy GPU. Keep the aerial view until the full frame is complete,
// capping the fence wait on mobile so a slow driver cannot stall reveal.
export async function pictureDrawn(gl:WebGL2RenderingContext,capped:boolean){
  const warmup=completeWarmup(gl)
  if(!capped)return warmup
  void warmup.catch(()=>{})
  let timer:number|undefined
  try{await Promise.race([warmup,new Promise<void>(resolve=>{timer=window.setTimeout(resolve,500)})])}
  finally{clearTimeout(timer)}
}

// Only loading shows how heavy the street is before the player feels it.
// `lighten` takes the seconds of one frame and says whether it cut the picture.
export async function gaugeStreet(gl:WebGL2RenderingContext,draw:()=>void,lighten:(seconds:number)=>boolean){
  let cost=Infinity
  for(let i=0;i<3;i++){
    const from=performance.now()
    draw()
    await completeWarmup(gl)
    cost=Math.min(cost,performance.now()-from)
  }
  if(!lighten(cost/1000))return
  draw()
  await completeWarmup(gl)
}

// A shader that the driver finishes on the road stops the picture. Finish
// those of the whole city behind the loading screen, boats included.
export async function finishShaders(boats:()=>Promise<void>,prime:()=>Promise<void>){
  await boats().catch(error=>console.error('boats',error))
  await prime().catch(error=>console.warn('city shaders',error))
}

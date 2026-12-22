import tavria from '../assets/tavria.glb'
import {directStart} from './menu.ts'
import {startup,progress,failed,openingInput} from './startup.ts'

async function fetchMap(url:string,from:number,to:number){
  const response=await fetch(url)
  if(!response.ok)throw Error('Map HTTP '+response.status)
  const length=Number(response.headers.get('content-length'))
  // A CDN can omit Content-Length or apply transfer compression. In either
  // case count the completed map once instead of guessing a byte total.
  if(!length||!response.body||typeof TransformStream==='undefined'||response.headers.has('content-encoding')){
    const bytes=new Uint8Array(await response.arrayBuffer())
    progress(to)
    return bytes
  }
  let loaded=0
  const stream=response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
    transform(chunk,controller){
      loaded+=chunk.length
      progress(Math.min(to,from+Math.floor((to-from)*loaded/length)))
      controller.enqueue(chunk)
    }
  }))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
async function launch(){
  const {opening,full}=document.getElementById('data')!.dataset
  if(directStart&&opening)startup.stage='street'
  progress(5)
  // Prepare the full city behind the flight while keeping early input playable.
  function loadSurvey(){
    if(full&&!startup.map){
      startup.map=fetchMap(full,directStart&&opening?1:5,19)
      // launch awaits the same promise below, including failures.
      void startup.map.catch(()=>{})
    }
  }
  if(directStart&&opening){
    // The viewer normally discovers the car only after Three.js has
    // downloaded and parsed. Request it alongside the street and renderer.
    const car=document.createElement('link')
    car.rel='preload';car.as='fetch';car.crossOrigin='anonymous';car.href=tavria
    document.head.append(car)
    const input=openingInput()
    try{
      const [module,bytes]=await Promise.all([import('./firstDrive.ts'),fetchMap(opening,5,25)])
      progress(50)
      await module.firstDrive(bytes,input,loadSurvey)
      // Let the browser present the controls and service the first input
      // before evaluating the large main module. The survey is in flight.
      if(!document.hidden)await new Promise<void>(resolve=>{
        const timer=setTimeout(resolve,500)
        requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve()}))
      })
    }catch(error){
      input.stop()
      // An unavailable starter must never strand a player on the title.
      console.warn('Loading the full city directly',error)
    }
  }
  if(startup.stage)startup.stage='city'
  loadSurvey()
  await Promise.all([startup.map,import('./main.ts')])
}
launch().catch(failed)

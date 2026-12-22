import {device} from './deviceProfile.ts'
import {directStart} from './menu.ts'
import {startup,progress,failed} from './startup.ts'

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
  progress(5)
  if(device.mobile&&directStart&&opening){
    try{
      const [module,bytes]=await Promise.all([import('./firstDrive.ts'),fetchMap(opening,5,25)])
      progress(50)
      await module.firstDrive(bytes)
    }catch(error){
      // An unavailable starter must never strand a player on the title.
      console.warn('Loading the full city directly',error)
    }
  }
  if(full){
    const map=fetchMap(full,startup.drive?1:5,19)
    startup.map=map
    await Promise.all([map,import('./main.ts')])
  }else await import('./main.ts')
}
launch().catch(failed)

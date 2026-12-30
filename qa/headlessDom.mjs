// Minimal headless DOM/canvas stub and worker_threads runner for geometry-only
// QA audits that inspect World/District/Player directly in Node without Chrome.
import {availableParallelism,loadavg} from 'node:os'
import {fileURLToPath} from 'node:url'
import {Worker} from 'node:worker_threads'
import {gunzipSync} from 'node:zlib'

let installed=false
export function installHeadlessDom(){
  if(installed)return
  installed=true
  const noop=()=>{}
  const gradient={addColorStop:noop},pattern={}
  // Plain object avoids Proxy trap overhead across millions of Canvas 2D calls during tile assembly.
  const ctx={
    save:noop,restore:noop,scale:noop,rotate:noop,translate:noop,transform:noop,setTransform:noop,resetTransform:noop,
    clearRect:noop,fillRect:noop,strokeRect:noop,beginPath:noop,closePath:noop,moveTo:noop,lineTo:noop,
    bezierCurveTo:noop,quadraticCurveTo:noop,arc:noop,arcTo:noop,ellipse:noop,rect:noop,roundRect:noop,
    fill:noop,stroke:noop,clip:noop,fillText:noop,strokeText:noop,drawImage:noop,putImageData:noop,
    setLineDash:noop,getLineDash:()=>[],reset:noop,
    measureText:t=>({width:String(t).length*8}),
    getImageData:(_,__,w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)}),
    createLinearGradient:()=>gradient,
    createRadialGradient:()=>gradient,
    createConicGradient:()=>gradient,
    createPattern:()=>pattern,
  }
  const el=()=>({width:1,height:1,style:{},getContext:()=>ctx,toDataURL:()=>'',addEventListener:noop,removeEventListener:noop,setAttribute:noop})
  globalThis.document={createElement:el,createElementNS:el}
  globalThis.Image=class{width=1;height=1;naturalWidth=1;naturalHeight=1;complete=true;addEventListener=noop;removeEventListener=noop;decode(){return Promise.resolve()}set src(_){}}
  globalThis.Path2D??=class{addPath=noop;closePath=noop;moveTo=noop;lineTo=noop;bezierCurveTo=noop;quadraticCurveTo=noop;arc=noop;arcTo=noop;ellipse=noop;rect=noop;roundRect=noop}
  globalThis.window=globalThis
}

export async function loadHeadless(loader){
  await import('./fastMath.mjs')
  const {sourceHooks}=await import('./sourceHooks.mjs')
  installHeadlessDom()
  sourceHooks()
  const warn=console.warn
  console.warn=(...a)=>{if(String(a[0]).startsWith('Decoding scans on the main thread'))return;warn(...a)}
  try{return await loader()}finally{console.warn=warn}
}

export async function indexedCityJson(){
  const [{cachedPayload},{indexedPayload}]=await loadHeadless(()=>Promise.all([
    import('../payloadCache.mjs'),
    import('../indexedPayload.mjs'),
  ]))
  return gunzipSync(Buffer.from(await cachedPayload(indexedPayload),'base64')).toString()
}

export async function createHeadlessScene(cityInput){
  const [{World},{District},{GroundQueue},{Player},{buildLandmarkObstacles},T]=await loadHeadless(()=>Promise.all([
    import('../src/geography.ts'),
    import('../src/stream.ts'),
    import('../src/groundQueue.ts'),
    import('../src/motion.ts'),
    import('../src/landmark-collision.ts'),
    import('three'),
  ]))
  const city=typeof cityInput==='string'?JSON.parse(cityInput):cityInput
  const world=new World(city)
  const scene=new T.Scene()
  const district=new District(world,scene,new GroundQueue('local'),false)
  const player=new Player(world)
  const landmark=buildLandmarkObstacles(world.city)
  player.obstacle=(x,z,r,_moving,climb)=>district.playerObstacle(x,z,r,climb)||landmark(x,z,r,player.y,climb)
  return {city:world.city,world,scene,district,player}
}

// Keep headless worker pools bounded so parallel agents and Chrome frames
// stay responsive; scale down automatically when host 1m load is already high.
export const defaultWorkers=(max=4)=>{
  const env=Number(process.env.ZP_HEADLESS_WORKERS)
  if(Number.isSafeInteger(env)&&env>=1)return Math.min(max,env)
  const cores=availableParallelism(),busy=loadavg()[0]>=cores*0.75
  const cap=busy?2:Math.min(max,Math.max(2,Math.floor(cores/3)))
  return Math.min(max,cap)
}

export function runWorkers(scriptUrl,tasks){
  const file=typeof scriptUrl==='string'&&!scriptUrl.startsWith('file:')?scriptUrl:fileURLToPath(scriptUrl)
  return Promise.all(tasks.map((workerData,index)=>new Promise((resolve,reject)=>{
    const w=new Worker(file,{workerData})
    let done=false
    w.once('message',msg=>{done=true;w.terminate();resolve(msg)})
    w.once('error',reject)
    w.once('exit',code=>{if(!done)reject(Error(`worker ${index} exited with code ${code}`))})
  })))
}

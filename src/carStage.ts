import StageWorker from './carStage.worker.ts?worker'
import {appleTouch,carWorker,device,phoneCarWorker,recovering} from './deviceProfile.ts'
import type {Ride} from './rides.ts'
import {winter} from './season.ts'

export type Ask={type:'start';canvas:OffscreenCanvas;phone:boolean;winter:boolean}|{type:'size';width:number;height:number;ratio:number}|
  {type:'show';model:number|Ride;hex?:number;tuning?:number}|{type:'turn';x:number;y:number}|{type:'rest'}
export type Tell={type:'shown';model:number|Ride}|{type:'failed';model:number|Ride;reason:string}

/** A car that turns under the pointer. Undefined where the browser cannot draw off the page. */
export function carStage(canvas:HTMLCanvasElement,tell:(m:Tell)=>void){
  // A phone that has just run out of memory keeps the pictures. So does every iPhone: with
  // a second 3D view beside the loading city, iOS took the city's picture away three times as often.
  if(recovering||appleTouch(navigator.userAgent,navigator.maxTouchPoints)||typeof canvas.transferControlToOffscreen!=='function')return
  let worker:Worker
  try{worker=new StageWorker({name:device.mobile?phoneCarWorker:carWorker})}catch{return}
  const ask=(m:Ask,move:Transferable[]=[])=>worker.postMessage(m,move)
  const paper=canvas.transferControlToOffscreen()
  ask({type:'start',canvas:paper,phone:device.mobile,winter},[paper])
  worker.onmessage=(e:MessageEvent<Tell>)=>tell(e.data)
  worker.onerror=e=>tell({type:'failed',model:-1,reason:e.message})
  const fit=()=>{
    const {clientWidth:width,clientHeight:height}=canvas
    if(width&&height)ask({type:'size',width,height,ratio:Math.min(devicePixelRatio,device.mobile?1.5:2)})
  }
  const watch=new ResizeObserver(fit)
  watch.observe(canvas)
  fit()
  let finger:number|undefined,x=0,y=0,rest:ReturnType<typeof setTimeout>|undefined
  canvas.onpointerdown=e=>{
    if(finger!==undefined)return
    finger=e.pointerId;x=e.clientX;y=e.clientY
    canvas.setPointerCapture(finger)
    clearTimeout(rest)
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==finger)return
    ask({type:'turn',x:(e.clientX-x)*.009,y:(e.clientY-y)*.004})
    x=e.clientX;y=e.clientY
  }
  canvas.onpointerup=canvas.onpointercancel=e=>{
    if(e.pointerId!==finger)return
    finger=undefined
    rest=setTimeout(()=>ask({type:'rest'}),4000)
  }
  return {
    show:(model:number|Ride,hex?:number,tuning=0)=>ask({type:'show',model,hex,tuning}),
    // The game needs the graphics memory next.
    stop(){clearTimeout(rest);watch.disconnect();worker.terminate()}
  }
}

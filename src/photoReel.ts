export function reelType(){
  if(typeof MediaRecorder==='undefined'||typeof HTMLCanvasElement.prototype.captureStream!=='function')return
  return ['video/mp4;codecs=avc1.420020','video/mp4;codecs=avc1'].find(type=>MediaRecorder.isTypeSupported(type))
}

export async function recordReel(source:HTMLCanvasElement,type:string,signal:AbortSignal,date:number){
  const frame=document.createElement('canvas')
  frame.width=720;frame.height=1280
  const ink=frame.getContext('2d')
  if(!ink)throw new Error('Reel canvas is unavailable')
  // Give the realtime encoder some room to drop frames while staying above 30 fps.
  const fps=40
  const stream=frame.captureStream(fps)
  let timer:number|undefined
  let pulses:number|undefined
  try{
    const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:3_000_000})
    const draw=()=>ink.drawImage(source,0,0,frame.width,frame.height)
    const chunks:Blob[]=[]
    const stop=()=>{if(recorder.state!=='inactive')recorder.stop()}
    signal.addEventListener('abort',stop,{once:true})
    try{
      return await new Promise<File>((resolve,reject)=>{
        recorder.ondataavailable=({data})=>{if(data.size)chunks.push(data)}
        recorder.onerror=event=>reject(event)
        recorder.onstop=()=>{
          if(signal.aborted){reject(signal.reason);return}
          if(!chunks.length){reject(new Error('Reel export contains no frames'));return}
          resolve(new File(chunks,'Zaporizhzhia-'+date+'-reel.mp4',{type:'video/mp4'}))
        }
        signal.throwIfAborted()
        recorder.start()
        draw()
        pulses=window.setInterval(draw,1000/fps)
        timer=window.setTimeout(stop,4000)
      })
    }finally{
      stop()
      signal.removeEventListener('abort',stop)
    }
  }finally{
    window.clearInterval(pulses)
    window.clearTimeout(timer)
    for(const track of stream.getTracks())track.stop()
  }
}

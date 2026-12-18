// Real voice notes with MediaRecorder behind a small controller so tests can drive it with fakes.
// Wix CMS rejects items from 500 KB; a base64 data URL grows by 4/3, so 255 KB of audio (340 KB encoded)
// leaves room for the screenshot and the text inside the request budget of changeRequests.ts.
export const maxAudioSec=60,maxAudioBytes=255_000
const audioBitrate=24000
// Recording stops a little early so the last chunk cannot cross the byte cap.
const softBytes=maxAudioBytes-audioBitrate/8*2
// Opus in WebM for Chrome, Firefox and Android; AAC in MP4 for Safari and iOS; Ogg for old Firefox.
export const audioTypes=['audio/webm;codecs=opus','audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm','audio/ogg;codecs=opus','audio/ogg']

type Chunk={data:Blob}
export type Recorder={
  state:string,mimeType:string
  ondataavailable:((e:Chunk)=>void)|null
  onstop:(()=>void)|null
  onerror:((e:unknown)=>void)|null
  start(timeslice?:number):void,stop():void
}
export type RecorderCtor={new(stream:MediaStream,options?:{mimeType?:string,audioBitsPerSecond?:number}):Recorder,isTypeSupported?(type:string):boolean}
export type Clip={blob:Blob,mime:string,durationSec:number,sizeBytes:number}
export type RecorderEnv={
  Recorder?:RecorderCtor
  getUserMedia?:(c:{audio:boolean|MediaTrackConstraints})=>Promise<MediaStream>
  now?:()=>number
  every?:(f:()=>void,ms:number)=>unknown
  cancel?:(t:unknown)=>void
  createUrl?:(b:Blob)=>string
  revokeUrl?:(url:string)=>void
}
export type RecState='idle'|'starting'|'recording'|'ready'
type Events={state(s:RecState):void,tick(sec:number):void,error(message:string):void}

export function recorderEnv(w:unknown):RecorderEnv{
  const g=w as {MediaRecorder?:RecorderCtor,navigator?:{mediaDevices?:{getUserMedia?:RecorderEnv['getUserMedia']}},URL?:typeof URL}|undefined
  const media=g?.navigator?.mediaDevices
  return {Recorder:g?.MediaRecorder,getUserMedia:media?.getUserMedia?c=>media.getUserMedia!(c):undefined,
    createUrl:g?.URL?.createObjectURL?b=>g.URL!.createObjectURL(b):undefined,revokeUrl:g?.URL?.revokeObjectURL?u=>g.URL!.revokeObjectURL(u):undefined}
}

// The first container the browser can record; '' lets the browser choose when it cannot tell.
export function pickMime(Ctor:Pick<RecorderCtor,'isTypeSupported'>|undefined){
  const probe=Ctor?.isTypeSupported
  if(typeof probe!=='function')return ''
  for(const type of audioTypes){
    try{if(probe.call(Ctor,type))return type}catch{/* An odd type string throws in old engines. */}
  }
  return ''
}

// Safari and every iOS browser share one microphone between Web Speech and MediaRecorder:
// running both can silence the recording, so dictation waits there.
export function sharedMicConflict(ua:string){
  return /AppleWebKit/.test(ua)&&!/(Chrome|Chromium|Edg|OPR)\//.test(ua)||/iP(hone|ad|od)/.test(ua)
}

export const clock=(sec:number)=>{
  const s=Math.max(0,Math.floor(sec))
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
export const kilobytes=(bytes:number)=>Math.max(1,Math.round(bytes/1024))+' КБ'

// Base64 without FileReader so Node tests run the same code as the browser.
export async function dataUrl(blob:Blob,mime=blob.type){
  const bytes=new Uint8Array(await blob.arrayBuffer())
  let binary=''
  for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000))
  return 'data:'+(mime||'application/octet-stream')+';base64,'+btoa(binary)
}

const failures:Record<string,string>={
  NotAllowedError:'Немає доступу до мікрофона. Дозвольте його в налаштуваннях браузера',
  SecurityError:'Браузер не дозволяє запис на цій сторінці',
  NotFoundError:'Мікрофон не знайдено',
  NotReadableError:'Мікрофон зайнятий іншою програмою',
  AbortError:'Запис перервано. Спробуйте ще раз'
}
export const unsupportedMessage='Запис голосу недоступний у цьому браузері. Напишіть текст або скористайтеся диктуванням'

export type VoiceRecorder=ReturnType<typeof voiceRecorder>
export function voiceRecorder(env:RecorderEnv,on:Events){
  const now=env.now??(()=>Date.now())
  const every=env.every??((f,ms)=>setInterval(f,ms)),cancel=env.cancel??(t=>clearInterval(t as number))
  let state:RecState='idle',stream:MediaStream|undefined,rec:Recorder|undefined,timer:unknown,began=0,bytes=0
  let chunks:Blob[]=[],clip:Clip|undefined,url:string|undefined,stopping:Promise<Clip|undefined>|undefined,finishStop:((c:Clip|undefined)=>void)|undefined
  let session=0,quiet=false
  const set=(next:RecState)=>{if(state!==next){state=next;on.state(next)}}
  const elapsed=()=>(now()-began)/1000
  function release(){
    if(timer!==undefined){cancel(timer);timer=undefined}
    for(const track of stream?.getTracks()??[])track.stop()
    stream=undefined
  }
  function unpreview(){
    if(url){env.revokeUrl?.(url);url=undefined}
  }
  function settle(value:Clip|undefined){
    const done=finishStop
    finishStop=undefined;stopping=undefined
    done?.(value)
  }
  function finish(r:Recorder,mime:string){
    if(r!==rec)return
    rec=undefined
    const durationSec=Math.round(Math.min(maxAudioSec,elapsed())*10)/10
    release()
    const type=(r.mimeType||mime||chunks[0]?.type||'audio/webm').split(';')[0]
    const blob=new Blob(chunks,{type})
    chunks=[]
    if(quiet){set('idle');settle(undefined);return}
    if(!blob.size){set('idle');on.error('Запис порожній. Спробуйте ще раз');settle(undefined);return}
    if(blob.size>maxAudioBytes){set('idle');on.error('Запис завеликий. Скоротіть до '+clock(maxAudioSec*maxAudioBytes/blob.size*.9));settle(undefined);return}
    clip={blob,mime:type,durationSec,sizeBytes:blob.size}
    set('ready')
    settle(clip)
  }
  function stop():Promise<Clip|undefined>{
    if(state==='starting'){session++;set('idle');return Promise.resolve(undefined)}
    if(!rec)return Promise.resolve(clip)
    const r=rec
    stopping??=new Promise(resolve=>{finishStop=resolve})
    if(timer!==undefined){cancel(timer);timer=undefined}
    try{if(r.state!=='inactive')r.stop();else finish(r,r.mimeType)}catch{finish(r,r.mimeType)}
    return stopping
  }
  async function start(){
    if(state==='starting'||state==='recording')return
    discard()
    if(!env.Recorder||!env.getUserMedia){on.error(unsupportedMessage);return}
    const mine=++session
    quiet=false
    set('starting')
    let media:MediaStream
    try{media=await env.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}})}
    catch(e){
      if(mine!==session)return
      set('idle')
      on.error(failures[(e as {name?:string})?.name??'']??'Не вдалося ввімкнути мікрофон')
      return
    }
    // Closed or cancelled while the permission prompt was open.
    if(mine!==session){for(const t of media.getTracks())t.stop();return}
    stream=media
    const mime=pickMime(env.Recorder)
    let r:Recorder
    try{r=new env.Recorder(media,{...(mime?{mimeType:mime}:{}),audioBitsPerSecond:audioBitrate})}
    catch{
      try{r=new env.Recorder(media)}
      catch{release();set('idle');on.error(unsupportedMessage);return}
    }
    rec=r;chunks=[];bytes=0
    r.ondataavailable=e=>{
      if(r!==rec||!e.data?.size)return
      chunks.push(e.data);bytes+=e.data.size
      if(bytes>=softBytes)void stop()
    }
    r.onstop=()=>finish(r,mime)
    r.onerror=()=>{if(r===rec){on.error('Запис перервано');void stop()}}
    try{r.start(1000)}
    catch{rec=undefined;release();set('idle');on.error('Не вдалося почати запис');return}
    began=now()
    set('recording')
    on.tick(0)
    timer=every(()=>{
      const sec=elapsed()
      on.tick(Math.min(sec,maxAudioSec))
      if(sec>=maxAudioSec)void stop()
    },250)
  }
  function discard(){
    unpreview()
    clip=undefined
    if(state==='ready')set('idle')
  }
  return {
    supported:!!(env.Recorder&&env.getUserMedia),
    get state(){return state},
    get clip(){return clip},
    // Seconds heard so far, or the length of the finished clip.
    get seconds(){return state==='recording'?Math.min(maxAudioSec,elapsed()):clip?.durationSec??0},
    start,
    stop,
    toggle(){return state==='recording'?stop():start()},
    // Deleting or re-recording drops the clip and its preview URL.
    discard,
    // The preview URL lives only while the form shows it.
    preview(){
      if(!clip||!env.createUrl)return
      return url??=env.createUrl(clip.blob)
    },
    unpreview,
    // Closing or sending: finish a running recording (kept as the clip) and free the microphone.
    async close(){
      const kept=await stop()
      unpreview()
      return kept
    },
    // Escape: drop the recording without a word and free the microphone.
    async cancel(){
      quiet=true
      await stop()
      discard()
    }
  }
}

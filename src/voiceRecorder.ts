import {tr} from './i18n.ts'
// Real voice notes with MediaRecorder behind a small controller so tests can drive it with fakes.
// Wix CMS rejects items from 500 KB; a base64 data URL grows by 4/3, so 255 KB of audio (340 KB encoded)
// leaves room for the screenshot and the text inside the request budget of changeRequests.ts.
export const maxAudioSec=60,maxAudioBytes=255_000
const audioBitrate=24000
// Recording stops a little early so the last chunk cannot cross the byte cap.
const softBytes=maxAudioBytes-audioBitrate/8*2
// Opus in WebM for Chrome, Firefox and Android; AAC in MP4 for Safari and iOS; Ogg for old Firefox.
export const audioTypes=['audio/webm;codecs=opus','audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm','audio/ogg;codecs=opus','audio/ogg']

// A microphone that delivers only its noise floor records a clip that plays as silence: every voice note
// filed from one device peaked near -37 dBFS. Speech peaks well above -30 dBFS, so a take that stays
// under it for quietAfterSec warns the player while they talk, and the finished clip is marked silent.
export const quietDb=-30,quietAfterSec=2
const quietPeak=10**(quietDb/20)
// The live meter spans -60..-10 dBFS: the noise floor sits at the bottom, a raised voice fills it.
export const meterLevel=(peak:number)=>peak>0?Math.min(1,Math.max(0,(20*Math.log10(peak)+60)/50)):0

type Chunk={data:Blob}
export type Recorder={
  state:string,mimeType:string
  ondataavailable:((e:Chunk)=>void)|null
  onstop:(()=>void)|null
  onerror:((e:unknown)=>void)|null
  start(timeslice?:number):void,stop():void
}
export type RecorderCtor={new(stream:MediaStream,options?:{mimeType?:string,audioBitsPerSecond?:number}):Recorder,isTypeSupported?(type:string):boolean}
// The loudest sample of the analysed window since the last call, 0..1; close() frees the audio graph.
type Meter={peak():number,close():void}
// silent is set only when a meter ran and never heard the voice threshold.
export type Clip={blob:Blob,mime:string,durationSec:number,sizeBytes:number,silent?:boolean}
export type RecorderEnv={
  Recorder?:RecorderCtor
  getUserMedia?:(c:{audio:boolean|MediaTrackConstraints})=>Promise<MediaStream>
  now?:()=>number
  every?:(f:()=>void,ms:number)=>unknown
  cancel?:(t:unknown)=>void
  createUrl?:(b:Blob)=>string
  revokeUrl?:(url:string)=>void
  meter?:(stream:MediaStream)=>Meter|undefined
}
export type RecState='idle'|'starting'|'recording'|'ready'
type Events={state(s:RecState):void,tick(sec:number):void,error(message:string):void,quiet?(on:boolean):void,level?(level:number):void}

export function recorderEnv(w:unknown):RecorderEnv{
  const g=w as {MediaRecorder?:RecorderCtor,navigator?:{mediaDevices?:{getUserMedia?:RecorderEnv['getUserMedia']}},URL?:typeof URL,
    AudioContext?:typeof AudioContext,webkitAudioContext?:typeof AudioContext}|undefined
  const media=g?.navigator?.mediaDevices
  const Context=g?.AudioContext??g?.webkitAudioContext
  return {Recorder:g?.MediaRecorder,getUserMedia:media?.getUserMedia?c=>media.getUserMedia!(c):undefined,
    createUrl:g?.URL?.createObjectURL?b=>g.URL!.createObjectURL(b):undefined,revokeUrl:g?.URL?.revokeObjectURL?u=>g.URL!.revokeObjectURL(u):undefined,
    meter:Context?stream=>streamMeter(Context,stream):undefined}
}

// The analyser hears the same processed track MediaRecorder encodes. Its largest window, 32768 samples, spans
// about 680 ms, so reads on the 250 ms timer overlap and see every sound in the take; narrower windows missed
// short sounds and marked real clips silent. No meter, no warning.
function streamMeter(Context:typeof AudioContext,stream:MediaStream):Meter|undefined{
  let ctx:AudioContext
  try{ctx=new Context()}catch{return}
  try{
    const node=ctx.createAnalyser()
    node.fftSize=32768
    // Chrome pulls audio only through graphs that reach the output; a dangling analyser read zeros from
    // some inputs while MediaRecorder got the sound. A muted path to the speakers keeps it fed.
    const mute=ctx.createGain()
    mute.gain.value=0
    ctx.createMediaStreamSource(stream).connect(node).connect(mute).connect(ctx.destination)
    // Suspended until a gesture on some engines; the record click is one, and resume() is harmless otherwise.
    void ctx.resume?.().catch(()=>{})
    const samples=new Float32Array(node.fftSize)
    return {
      peak(){
        node.getFloatTimeDomainData(samples)
        let top=0
        for(const v of samples){const a=Math.abs(v);if(a>top)top=a}
        return top
      },
      close(){void ctx.close().catch(()=>{})}
    }
  }catch{void ctx.close().catch(()=>{});return}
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

export const clock=(sec:number)=>{
  const s=Math.max(0,Math.floor(sec))
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
export const kilobytes=(bytes:number)=>Math.max(1,Math.round(bytes/1024))+tr(' КБ')

// Base64 without FileReader so Node tests run the same code as the browser.
export async function dataUrl(blob:Blob,mime=blob.type){
  const bytes=new Uint8Array(await blob.arrayBuffer())
  let binary=''
  for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000))
  return 'data:'+(mime||'application/octet-stream')+';base64,'+btoa(binary)
}

const failures:Record<string,string>={
  NotAllowedError:tr('Немає доступу до мікрофона. Дозвольте його в налаштуваннях браузера'),
  SecurityError:tr('Браузер не дозволяє запис на цій сторінці'),
  NotFoundError:tr('Мікрофон не знайдено'),
  NotReadableError:tr('Мікрофон зайнятий іншою програмою'),
  AbortError:tr('Запис перервано. Спробуйте ще раз')
}
export const unsupportedMessage=tr('Запис голосу недоступний у цьому браузері. Перейдіть на «Текст» і напишіть')

export type VoiceRecorder=ReturnType<typeof voiceRecorder>
export function voiceRecorder(env:RecorderEnv,on:Events){
  const now=env.now??(()=>Date.now())
  const every=env.every??((f,ms)=>setInterval(f,ms)),cancel=env.cancel??(t=>clearInterval(t as number))
  let state:RecState='idle',stream:MediaStream|undefined,rec:Recorder|undefined,timer:unknown,began=0,bytes=0
  let chunks:Blob[]=[],clip:Clip|undefined,url:string|undefined,stopping:Promise<Clip|undefined>|undefined,finishStop:((c:Clip|undefined)=>void)|undefined
  let session=0,meter:Meter|undefined,loudest=0,warned=false
  const set=(next:RecState)=>{if(state!==next){state=next;on.state(next)}}
  const elapsed=()=>(now()-began)/1000
  // A live microphone always carries some noise; only exact zeros mean the meter never got audio,
  // so that is unknown rather than silent and never blocks a voice note.
  const heardNothing=()=>loudest>0&&loudest<quietPeak
  // The warning stays up until the voice is heard or the take ends.
  function listen(){
    if(!meter)return
    let peak:number
    try{peak=meter.peak()}catch{meter.close();meter=undefined;on.level?.(0);return}
    loudest=Math.max(loudest,peak)
    on.level?.(meterLevel(peak))
    const hush=heardNothing()&&elapsed()>=quietAfterSec
    if(hush!==warned){warned=hush;on.quiet?.(hush)}
  }
  function release(){
    if(timer!==undefined){cancel(timer);timer=undefined}
    if(warned){warned=false;on.quiet?.(false)}
    if(meter){meter.close();meter=undefined;on.level?.(0)}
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
    listen()
    const silent=!!meter&&heardNothing()
    release()
    const type=(r.mimeType||mime||chunks[0]?.type||'audio/webm').split(';')[0]
    const blob=new Blob(chunks,{type})
    chunks=[]
    if(!blob.size){set('idle');on.error(tr('Запис порожній. Спробуйте ще раз'));settle(undefined);return}
    if(blob.size>maxAudioBytes){set('idle');on.error(tr('Запис завеликий. Скоротіть до ')+clock(maxAudioSec*maxAudioBytes/blob.size*.9));settle(undefined);return}
    clip={blob,mime:type,durationSec,sizeBytes:blob.size,...(silent?{silent}:{})}
    set('ready')
    settle(clip)
  }
  function stop():Promise<Clip|undefined>{
    // MediaRecorder becomes inactive before it delivers the last chunk and onstop.
    if(stopping)return stopping
    if(state==='starting'){session++;set('idle');return Promise.resolve(undefined)}
    if(!rec)return Promise.resolve(clip)
    const r=rec
    const pending=new Promise<Clip|undefined>(resolve=>{finishStop=resolve})
    stopping=pending
    if(timer!==undefined){cancel(timer);timer=undefined}
    listen()
    try{if(r.state!=='inactive')r.stop();else finish(r,r.mimeType)}catch{finish(r,r.mimeType)}
    return pending
  }
  async function start(){
    if(state==='starting'||state==='recording')return
    discard()
    if(!env.Recorder||!env.getUserMedia){on.error(unsupportedMessage);return}
    const mine=++session
    set('starting')
    let media:MediaStream
    try{media=await env.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}})}
    catch(e){
      if(mine!==session)return
      set('idle')
      on.error(failures[(e as {name?:string})?.name??'']??tr('Не вдалося ввімкнути мікрофон'))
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
    rec=r;chunks=[];bytes=0;loudest=0;warned=false
    try{meter=env.meter?.(media)}catch{meter=undefined}
    r.ondataavailable=e=>{
      if(r!==rec||!e.data?.size)return
      chunks.push(e.data);bytes+=e.data.size
      if(bytes>=softBytes)void stop()
    }
    r.onstop=()=>finish(r,mime)
    r.onerror=()=>{if(r===rec){on.error(tr('Запис перервано'));void stop()}}
    try{r.start(1000)}
    catch{rec=undefined;release();set('idle');on.error(tr('Не вдалося почати запис'));return}
    began=now()
    set('recording')
    on.tick(0)
    timer=every(()=>{
      const sec=elapsed()
      on.tick(Math.min(sec,maxAudioSec))
      listen()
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
      // Reopening can beat onstop. Detach first so the cancelled recorder's
      // last chunk and stop event cannot affect the next take.
      session++
      const old=rec
      rec=undefined
      if(old&&old.state!=='inactive')try{old.stop()}catch{/* Release tracks below even if stop failed. */}
      release()
      chunks=[]
      settle(undefined)
      discard()
      set('idle')
    }
  }
}

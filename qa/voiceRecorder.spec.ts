import {test} from 'node:test'
import assert from 'node:assert/strict'
import {audioTypes,clock,dataUrl,kilobytes,maxAudioBytes,maxAudioSec,pickMime,recorderEnv,sharedMicConflict,unsupportedMessage,voiceRecorder,
  type Recorder,type RecorderEnv,type RecState} from '../src/voiceRecorder.ts'

class Track{stopped=false;stop(){this.stopped=true}}
const stream=()=>{
  const tracks=[new Track()]
  return {tracks,getTracks:()=>tracks} as unknown as MediaStream&{tracks:Track[]}
}
// A scripted MediaRecorder: tests push chunks; stop() flushes the last chunk, then onstop, like browsers do.
class FakeRecorder implements Recorder{
  static all:FakeRecorder[]=[]
  static supported=new Set(['audio/webm;codecs=opus'])
  static isTypeSupported(type:string){return FakeRecorder.supported.has(type)}
  state='inactive';mimeType:string;timeslice?:number;last=new Blob(['end'])
  ondataavailable:Recorder['ondataavailable']=null
  onstop:Recorder['onstop']=null
  onerror:Recorder['onerror']=null
  options:{mimeType?:string,audioBitsPerSecond?:number}
  constructor(_stream:MediaStream,options:{mimeType?:string,audioBitsPerSecond?:number}={}){
    this.options=options;this.mimeType=options.mimeType??'';FakeRecorder.all.push(this)
  }
  start(timeslice?:number){this.state='recording';this.timeslice=timeslice}
  stop(){
    this.state='inactive'
    queueMicrotask(()=>{this.ondataavailable?.({data:this.last});this.onstop?.()})
  }
  chunk(bytes:number){this.ondataavailable?.({data:new Blob([new Uint8Array(bytes)])})}
}
function harness(over:Partial<RecorderEnv>={}){
  FakeRecorder.all=[];FakeRecorder.supported=new Set(['audio/webm;codecs=opus'])
  let now=0,tick:(()=>void)|undefined
  const streams:ReturnType<typeof stream>[]=[],urls={made:[] as string[],revoked:[] as string[]},cleared:unknown[]=[]
  const log={state:[] as RecState[],tick:[] as number[],error:[] as string[]}
  const env:RecorderEnv={Recorder:FakeRecorder,getUserMedia:async()=>{const s=stream();streams.push(s);return s},now:()=>now,
    every:f=>{tick=f;return 'timer'},cancel:t=>{cleared.push(t);tick=undefined},
    createUrl:()=>{const u='blob:'+urls.made.length;urls.made.push(u);return u},revokeUrl:u=>{urls.revoked.push(u)},...over}
  const rec=voiceRecorder(env,{state:s=>log.state.push(s),tick:s=>log.tick.push(s),error:e=>log.error.push(e)})
  return {rec,log,streams,urls,cleared,last:()=>FakeRecorder.all.at(-1)!,advance(ms:number){now+=ms;tick?.()},get ticking(){return !!tick}}
}

test('picks the first supported low-bitrate voice container, or lets the browser choose',()=>{
  assert.equal(pickMime({isTypeSupported:t=>t==='audio/webm;codecs=opus'}),'audio/webm;codecs=opus')
  // Safari: no WebM, AAC in MP4.
  assert.equal(pickMime({isTypeSupported:t=>t.startsWith('audio/mp4')}),'audio/mp4;codecs=mp4a.40.2')
  assert.equal(pickMime({isTypeSupported:t=>t==='audio/mp4'}),'audio/mp4')
  assert.equal(pickMime({isTypeSupported:t=>t==='audio/webm'}),'audio/webm')
  assert.equal(pickMime({isTypeSupported:t=>t==='audio/ogg;codecs=opus'}),'audio/ogg;codecs=opus')
  assert.equal(pickMime({isTypeSupported:()=>false}),'')
  assert.equal(pickMime({isTypeSupported:()=>{throw Error('bad')}}),'')
  assert.equal(pickMime({}),'')
  assert.equal(pickMime(undefined),'')
  assert.equal(audioTypes[0],'audio/webm;codecs=opus')
})

test('Safari and every iOS browser keep dictation off while recording; Chromium and Firefox may run both',()=>{
  const ua={
    iosSafari:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    iosChrome:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
    macSafari:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    android:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
    desktop:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    firefox:'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'}
  assert.deepEqual(Object.fromEntries(Object.entries(ua).map(([k,v])=>[k,sharedMicConflict(v)])),
    {iosSafari:true,iosChrome:true,macSafari:true,android:false,desktop:false,firefox:false})
})

test('records with the chosen type at 24 kbps, ticks the timer, stops into a clip and frees the microphone',async()=>{
  const h=harness()
  assert.equal(h.rec.supported,true)
  await h.rec.toggle()
  const r=h.last()
  assert.deepEqual(r.options,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:24000})
  assert.equal(r.timeslice,1000,'chunks every second so the size cap is watched')
  assert.deepEqual(h.log.state,['starting','recording'])
  h.advance(5000)
  assert.deepEqual(h.log.tick,[0,5])
  assert.equal(clock(h.log.tick.at(-1)!)+' / '+clock(maxAudioSec),'0:05 / 1:00')
  r.chunk(4000)
  const clip=await h.rec.toggle()
  assert.ok(clip)
  assert.deepEqual({mime:clip.mime,durationSec:clip.durationSec,sizeBytes:clip.sizeBytes},{mime:'audio/webm',durationSec:5,sizeBytes:4003})
  assert.equal(h.rec.state,'ready')
  assert.equal(h.streams[0].tracks[0].stopped,true,'track.stop() after recording')
  assert.equal(h.ticking,false,'timer cleared')
  assert.equal(h.rec.preview(),'blob:0')
  assert.equal(h.rec.preview(),'blob:0','one URL per shown clip')
})

test('delete and re-record drop the clip and revoke its preview URL',async()=>{
  const h=harness()
  await h.rec.start();h.last().chunk(10);await h.rec.stop()
  h.rec.preview()
  h.rec.discard()
  assert.equal(h.rec.clip,undefined)
  assert.equal(h.rec.state,'idle')
  assert.deepEqual(h.urls.revoked,['blob:0'])
  await h.rec.start();h.last().chunk(10);await h.rec.stop()
  h.rec.preview()
  await h.rec.start()
  assert.deepEqual(h.urls.revoked,['blob:0','blob:1'],'starting over revokes the previous preview')
  assert.equal(h.rec.clip,undefined)
  assert.equal(FakeRecorder.all.length,3)
})

test('closing keeps a finished clip in memory but frees the microphone and the preview URL',async()=>{
  const h=harness()
  await h.rec.start();h.advance(2000);h.last().chunk(50)
  h.rec.preview()
  const kept=await h.rec.close()
  assert.equal(kept?.sizeBytes,53)
  assert.equal(h.streams[0].tracks[0].stopped,true)
  assert.deepEqual(h.urls.revoked,[])
  // No preview was made while recording; a preview made later is revoked by close().
  h.rec.preview()
  await h.rec.close()
  assert.deepEqual(h.urls.revoked,['blob:0'])
  assert.equal(h.rec.clip,kept)
  assert.equal(h.rec.preview(),'blob:1','reopening makes a new URL')
})

test('the 60 second cap stops the recording cleanly',async()=>{
  const h=harness()
  await h.rec.start()
  h.last().chunk(100)
  h.advance(59_750)
  assert.equal(h.rec.state,'recording')
  h.advance(400)
  assert.equal(h.last().state,'inactive','auto-stop at the cap')
  await new Promise(r=>setTimeout(r))
  assert.equal(h.rec.state,'ready')
  assert.equal(h.rec.clip?.durationSec,60)
  assert.equal(h.log.tick.at(-1),60)
  assert.equal(h.streams[0].tracks[0].stopped,true)
})

test('the byte cap stops early, and an oversized clip is refused with a message',async()=>{
  const h=harness()
  await h.rec.start()
  h.last().chunk(maxAudioBytes-5_000)
  assert.equal(h.last().state,'inactive','stops before the item would cross the Wix limit')
  await new Promise(r=>setTimeout(r))
  assert.ok(h.rec.clip!.sizeBytes<=maxAudioBytes)
  const big=harness()
  await big.rec.start()
  big.last().last=new Blob([new Uint8Array(maxAudioBytes+1)])
  assert.equal(await big.rec.stop(),undefined)
  assert.equal(big.rec.state,'idle')
  assert.match(big.log.error[0],/^Запис завеликий/)
  assert.equal(big.streams[0].tracks[0].stopped,true)
})

test('denied permission, a missing microphone and unsupported browsers explain themselves',async()=>{
  for(const [name,message] of [['NotAllowedError','Немає доступу до мікрофона. Дозвольте його в налаштуваннях браузера'],
    ['NotFoundError','Мікрофон не знайдено'],['Weird','Не вдалося ввімкнути мікрофон']]){
    const h=harness({getUserMedia:async()=>{throw Object.assign(Error('no'),{name})}})
    await h.rec.start()
    assert.deepEqual(h.log.error,[message])
    assert.equal(h.rec.state,'idle')
  }
  for(const env of [{Recorder:undefined},{getUserMedia:undefined}]){
    const h=harness(env)
    assert.equal(h.rec.supported,false)
    await h.rec.start()
    assert.deepEqual(h.log.error,[unsupportedMessage])
    assert.deepEqual(h.log.state,[])
  }
  assert.equal(voiceRecorder(recorderEnv({}),{state(){},tick(){},error(){}}).supported,false)
  assert.equal(voiceRecorder(recorderEnv(undefined),{state(){},tick(){},error(){}}).supported,false)
})

test('a recorder that rejects the options falls back to browser defaults',async()=>{
  let calls=0
  class Picky extends FakeRecorder{
    constructor(s:MediaStream,o?:{mimeType?:string}){if(o&&calls++===0)throw Error('NotSupportedError');super(s,o)}
  }
  const h=harness({Recorder:Picky})
  await h.rec.start()
  assert.deepEqual(h.last().options,{})
  assert.equal(h.rec.state,'recording')
})

test('closing during the permission prompt releases the late stream',async()=>{
  let grant:(s:MediaStream)=>void=()=>{}
  const s=stream()
  const h=harness({getUserMedia:()=>new Promise(r=>{grant=r})})
  const started=h.rec.start()
  assert.equal(h.rec.state,'starting')
  assert.equal(await h.rec.close(),undefined)
  grant(s)
  await started
  assert.equal(s.tracks[0].stopped,true)
  assert.equal(h.rec.state,'idle')
  assert.equal(FakeRecorder.all.length,0)
})

test('an empty recording is not a clip',async()=>{
  const h=harness()
  await h.rec.start()
  h.last().last=new Blob([])
  assert.equal(await h.rec.stop(),undefined)
  assert.deepEqual(h.log.error,['Запис порожній. Спробуйте ще раз'])
})

test('clips become base64 data URLs byte for byte',async()=>{
  const bytes=Uint8Array.from({length:70000},(_,i)=>i*7%256)
  const url=await dataUrl(new Blob([bytes]),'audio/webm')
  assert.match(url,/^data:audio\/webm;base64,/)
  assert.deepEqual(new Uint8Array(Buffer.from(url.split(',')[1],'base64')),bytes)
  assert.equal(await dataUrl(new Blob([]),''),'data:application/octet-stream;base64,')
  assert.equal(kilobytes(46_000),'45 КБ')
  assert.equal(kilobytes(10),'1 КБ')
  assert.equal(clock(65.9),'1:05')
})

test('cancel drops a running recording without a message and frees the microphone; seconds follow the take',async()=>{
  const h=harness()
  assert.equal(h.rec.seconds,0)
  await h.rec.start();h.advance(2500)
  assert.equal(h.rec.seconds,2.5)
  h.last().last=new Blob([])
  await h.rec.cancel()
  assert.deepEqual(h.log.error,[],'an empty take is not reported on cancel')
  assert.equal(h.rec.state,'idle')
  assert.equal(h.rec.clip,undefined)
  assert.equal(h.streams[0].tracks[0].stopped,true)
  await h.rec.start();h.advance(3000);h.last().last=new Blob([])
  assert.equal(await h.rec.stop(),undefined)
  assert.deepEqual(h.log.error,['Запис порожній. Спробуйте ще раз'],'a new take reports again')
  await h.rec.start();h.advance(1200);await h.rec.stop()
  assert.equal(h.rec.seconds,1.2,'a finished clip keeps its length')
  await h.rec.cancel()
  assert.equal(h.rec.clip,undefined)
})

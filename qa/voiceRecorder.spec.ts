import {test} from 'node:test'
import assert from 'node:assert/strict'
import {audioTypes,clock,meterLevel,quietAfterSec,quietDb,dataUrl,kilobytes,maxAudioBytes,maxAudioSec,pickMime,recorderEnv,unsupportedMessage,voiceRecorder,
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
  const log={state:[] as RecState[],tick:[] as number[],error:[] as string[],quiet:[] as boolean[]}
  const env:RecorderEnv={Recorder:FakeRecorder,getUserMedia:async()=>{const s=stream();streams.push(s);return s},now:()=>now,
    every:f=>{tick=f;return 'timer'},cancel:t=>{cleared.push(t);tick=undefined},
    createUrl:()=>{const u='blob:'+urls.made.length;urls.made.push(u);return u},revokeUrl:u=>{urls.revoked.push(u)},...over}
  const rec=voiceRecorder(env,{state:s=>log.state.push(s),tick:s=>log.tick.push(s),error:e=>log.error.push(e),quiet:q=>log.quiet.push(q)})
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

test('repeated stop waits for the same final chunk even after MediaRecorder goes inactive',async()=>{
  for(const earlier of [0,20]){
    const h=harness()
    await h.rec.start()
    h.advance(1200)
    if(earlier)h.last().chunk(earlier)
    const first=h.rec.stop()
    assert.equal(h.last().state,'inactive')
    const second=h.rec.stop()
    const [a,b]=await Promise.all([first,second])
    assert.equal(a?.sizeBytes,earlier+3,'keep the final chunk even when it is the only one')
    assert.equal(b,a)
    assert.equal(h.rec.clip,a)
    assert.deepEqual(h.log.error,[])
    assert.equal(h.rec.state,'ready')
  }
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

test('reopening immediately after Escape starts a new take before the old onstop arrives',async()=>{
  for(const flushing of [false,true]){
    const h=harness()
    await h.rec.start()
    const old=h.last()
    old.chunk(17)
    const pending=flushing?h.rec.stop():undefined
    const closing=h.rec.cancel()
    const restart=h.rec.start()
    await Promise.all([closing,restart])
    assert.equal(await pending,undefined)
    assert.equal(h.streams[0].tracks[0].stopped,true)
    assert.equal(h.rec.state,'recording')
    assert.notEqual(h.last(),old)
    old.chunk(40)
    old.onstop?.()
    assert.equal(h.streams[1].tracks[0].stopped,false)
    assert.equal((await h.rec.stop())?.sizeBytes,3)
    assert.deepEqual(h.log.error,[])
  }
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

// A scripted level: each peak() returns the current value, like an analyser window.
function levels(){
  const m={level:0,closed:0,peak:()=>m.level,close:()=>{m.closed++}}
  return m
}
const db=(v:number)=>10**(v/20)

test('a microphone that stays at its noise floor warns while recording and marks the clip silent',async()=>{
  const m=levels()
  const h=harness({meter:()=>m})
  m.level=db(-37)
  await h.rec.start()
  h.advance(1000)
  assert.deepEqual(h.log.quiet,[],'no warning before quietAfterSec')
  h.advance(quietAfterSec*1000)
  assert.deepEqual(h.log.quiet,[true])
  h.advance(500)
  assert.deepEqual(h.log.quiet,[true],'warned once')
  h.last().chunk(400)
  const clip=await h.rec.stop()
  assert.equal(clip?.silent,true)
  assert.deepEqual(h.log.quiet,[true,false],'the warning clears when the take ends')
  assert.equal(m.closed,1,'the audio graph is freed with the microphone')
})

test('the voice clears the warning and the clip is not silent',async()=>{
  const m=levels()
  const h=harness({meter:()=>m})
  m.level=db(-45)
  await h.rec.start()
  h.advance(2500)
  assert.deepEqual(h.log.quiet,[true])
  m.level=db(quietDb+12)
  h.advance(250)
  m.level=db(-45)
  h.advance(2000)
  assert.deepEqual(h.log.quiet,[true,false],'one word is enough: the peak is kept for the take')
  const clip=await h.rec.stop()
  assert.equal(clip?.silent,undefined)
})

test('without a meter nothing is judged silent',async()=>{
  const h=harness({meter:()=>undefined})
  await h.rec.start()
  h.advance(5000)
  const clip=await h.rec.stop()
  assert.ok(clip)
  assert.equal(clip.silent,undefined)
  assert.deepEqual(h.log.quiet,[])
})

test('a meter that throws is dropped without breaking the take',async()=>{
  const h=harness({meter:()=>({peak:()=>{throw Error('gone')},close(){}})})
  await h.rec.start()
  h.advance(3000)
  const clip=await h.rec.stop()
  assert.ok(clip)
  assert.equal(clip.silent,undefined)
  assert.deepEqual(h.log.error,[])
})

test('a meter that reads only exact zeros is unknown, not silent',async()=>{
  const m=levels()
  const h=harness({meter:()=>m})
  await h.rec.start()
  h.advance(4000)
  const clip=await h.rec.stop()
  assert.equal(clip?.silent,undefined)
  assert.deepEqual(h.log.quiet,[])
})

test('the live level follows each window and drops to zero when the take ends',async()=>{
  assert.equal(meterLevel(0),0)
  assert.equal(meterLevel(db(-60)),0)
  assert.equal(meterLevel(db(-35)),.5)
  assert.equal(meterLevel(1),1)
  const m=levels(),seen:number[]=[]
  const rec=voiceRecorder({Recorder:FakeRecorder,getUserMedia:async()=>stream(),now:()=>0,every:()=>'t',cancel(){},meter:()=>m},
    {state(){},tick(){},error(){},level:v=>seen.push(v)})
  await rec.start()
  m.level=db(-35)
  await rec.stop()
  assert.equal(seen[0],.5)
  assert.equal(seen.at(-1),0,"the ring empties with the microphone")
})

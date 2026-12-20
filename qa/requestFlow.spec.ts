import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {InputMethod,Result} from '../src/changeRequests.ts'
import {minAudioSec,type Outgoing,requestFlow,silentNote,unsupportedNote} from '../src/requestFlow.ts'
import {voiceRecorder,type Recorder,type RecorderEnv} from '../src/voiceRecorder.ts'

class Track{stopped=false;stop(){this.stopped=true}}
// Browsers flush the last chunk, then fire onstop, after stop().
class FakeRecorder implements Recorder{
  static all:FakeRecorder[]=[]
  state='inactive';mimeType='audio/webm';last=new Blob(['voice'])
  ondataavailable:Recorder['ondataavailable']=null
  onstop:Recorder['onstop']=null
  onerror:Recorder['onerror']=null
  constructor(){FakeRecorder.all.push(this)}
  start(){this.state='recording'}
  stop(){
    this.state='inactive'
    queueMicrotask(()=>{this.ondataavailable?.({data:this.last});this.onstop?.()})
  }
}
type Over=Partial<RecorderEnv>&{reply?:Result|(()=>Promise<Result>)}
function harness(over:Over={}){
  FakeRecorder.all=[]
  let now=0,tick:(()=>void)|undefined
  const tracks:Track[]=[],asked:unknown[]=[],sent:Outgoing[]=[]
  const view={text:'',method:undefined as InputMethod|undefined,manual:0,said:[] as [string,string][],busy:[] as boolean[],failed:[] as string[],
    closed:[] as string[],errors:[] as string[]}
  const env:RecorderEnv={Recorder:FakeRecorder as unknown as RecorderEnv['Recorder'],
    getUserMedia:async c=>{asked.push(c);const t=new Track();tracks.push(t);return {getTracks:()=>[t]} as unknown as MediaStream},
    now:()=>now,every:f=>{tick=f;return 'timer'},cancel:()=>{tick=undefined},createUrl:()=>'blob:x',revokeUrl:()=>{},...over}
  const mic=voiceRecorder(env,{state(){},tick(){},error:m=>{view.errors.push(m);flow.error(m)}})
  const flow=requestFlow(mic,async request=>{
    sent.push(request)
    const reply=over.reply??{state:'sent',id:1}
    return typeof reply==='function'?reply():reply
  },{
    text:()=>view.text,method:()=>view.method,manual:()=>{view.manual++},say:(m,k='')=>{view.said.push([m,k])},
    busy:on=>{view.busy.push(on)},failed:m=>{view.failed.push(m)},sent:r=>{view.closed.push(r.state)}
  })
  const settle=()=>new Promise(r=>setTimeout(r))
  return {flow,mic,view,sent,tracks,asked,settle,advance(ms:number){now+=ms;tick?.()}}
}

test('opening starts the recording in the same gesture, without a click',async()=>{
  const h=harness()
  h.flow.open()
  assert.equal(h.asked.length,1,'getUserMedia is called synchronously inside the I handler')
  assert.equal(h.mic.state,'starting')
  await h.settle()
  assert.equal(h.mic.state,'recording')
  assert.equal(FakeRecorder.all[0].state,'recording')
  assert.equal(h.view.manual,0,'the text field stays folded')
  h.flow.open()
  assert.equal(h.asked.length,1,'a second open does not ask again')
})

test('the text mode opens without the microphone and sends typed text',async()=>{
  const h=harness()
  h.flow.open(false)
  assert.equal(h.asked.length,0,'no permission prompt in the text mode')
  assert.equal(h.mic.state,'idle')
  assert.equal(h.view.manual,0)
  h.view.text='Немає лавки'
  await h.flow.submit()
  assert.deepEqual(h.sent.map(r=>[r.text,r.method,!!r.clip]),[['Немає лавки','text',false]])
  assert.deepEqual(h.view.closed,['sent'])
})

test('Enter while recording stops, waits for the clip, sends it and closes',async()=>{
  const h=harness()
  h.flow.open();await h.settle()
  h.advance(4200)
  const done=h.flow.submit()
  assert.equal(h.flow.sending,true)
  assert.equal(h.mic.state,'recording','the last chunk is still on its way')
  await done
  assert.equal(h.sent.length,1)
  const [request]=h.sent
  assert.equal(request.text,'')
  assert.equal(request.method,'voice')
  assert.equal(request.clip?.mime,'audio/webm')
  assert.equal(request.clip?.durationSec,4.2)
  assert.equal(request.clip?.sizeBytes,5)
  assert.deepEqual(h.view.closed,['sent'],'the panel closes back to the game')
  assert.equal(h.tracks[0].stopped,true,'microphone released')
  assert.equal(h.mic.clip,undefined,'the sent clip is dropped')
  assert.equal(h.flow.active,false)
  assert.deepEqual(h.view.busy,[true,false])
  await h.flow.submit()
  assert.equal(h.sent.length,1,'a second Enter after closing sends nothing')
})

test('typed text rides with the voice note as one request',async()=>{
  const h=harness({reply:{state:'queued'}})
  h.flow.open();await h.settle();h.advance(2000)
  h.view.text='  Бракує лавки  ';h.view.method='text'
  await h.flow.submit()
  assert.equal(h.sent[0].text,'Бракує лавки')
  assert.equal(h.sent[0].method,'mixed')
  assert.ok(h.sent[0].clip)
  assert.deepEqual(h.view.closed,['queued'],'offline: queued and closed')
})

test('the Enter that comes too soon keeps recording instead of sending a breath',async()=>{
  const h=harness()
  h.flow.open()
  await h.flow.submit()
  assert.equal(h.sent.length,0,'nothing sent while the microphone starts')
  await h.settle()
  h.advance(minAudioSec*1000-100)
  await h.flow.submit()
  assert.equal(h.sent.length,0)
  assert.equal(h.mic.state,'recording','still recording')
  h.advance(200)
  await h.flow.submit()
  assert.equal(h.sent.length,1)
})

test('a stopped clip sends at once; re-recording replaces it',async()=>{
  const h=harness()
  h.flow.open();await h.settle();h.advance(3000)
  const first=await h.mic.stop()
  assert.equal(h.mic.state,'ready')
  await h.mic.start();await h.settle()
  assert.equal(h.mic.state,'recording','«Перезаписати» records again')
  h.advance(1500);await h.mic.stop()
  await h.flow.submit()
  assert.notEqual(h.sent[0].clip,first)
  assert.equal(h.sent[0].clip?.durationSec,1.5)
})

test('Escape drops the recording, frees the microphone and sends nothing',async()=>{
  const h=harness()
  h.flow.open();await h.settle();h.advance(5000)
  assert.equal(h.flow.cancel(),true)
  await h.settle()
  assert.equal(h.sent.length,0)
  assert.equal(h.mic.clip,undefined)
  assert.equal(h.mic.state,'idle')
  assert.equal(h.tracks[0].stopped,true)
  assert.deepEqual(h.view.errors,[],'no "empty recording" message on cancel')
  await h.flow.submit()
  assert.equal(h.sent.length,0)
  // Cancelling while the permission prompt is open releases the late stream.
  let grant:(s:MediaStream)=>void=()=>{}
  const late=new Track()
  const p=harness({getUserMedia:()=>new Promise(r=>{grant=r})})
  p.flow.open()
  p.flow.cancel()
  grant({getTracks:()=>[late]} as unknown as MediaStream)
  await p.settle()
  assert.equal(late.stopped,true)
  assert.equal(FakeRecorder.all.length,0)
})

test('a denied or missing microphone unfolds the text field, and typed text still sends',async()=>{
  const h=harness({getUserMedia:async()=>{throw Object.assign(Error('no'),{name:'NotAllowedError'})}})
  h.flow.open();await h.settle()
  assert.equal(h.view.manual,1)
  assert.deepEqual(h.view.said.at(-1),['Немає доступу до мікрофона. Дозвольте його в налаштуваннях браузера','error'])
  await h.flow.submit()
  assert.equal(h.sent.length,0,'nothing to send yet')
  assert.match(h.view.said.at(-1)![0],/^Опишіть/)
  h.view.text='Тут має бути зупинка';h.view.method='text'
  await h.flow.submit()
  assert.deepEqual(h.sent.map(r=>[r.text,r.method,r.clip]),[['Тут має бути зупинка','text',undefined]])
  assert.deepEqual(h.view.closed,['sent'])

  const old=harness({Recorder:undefined})
  old.flow.open()
  assert.deepEqual(old.view.said,[[unsupportedNote,'error']])
  assert.equal(old.view.manual,1)
  assert.equal(old.asked.length,0)
})

test('a refused request stays open with its clip, and Enter tries again',async()=>{
  let replies:Result[]=[{state:'failed',message:'Сервер не прийняв запит (400)'},{state:'sent'}]
  const h=harness({reply:async()=>replies.shift()!})
  h.flow.open();await h.settle();h.advance(2000)
  await h.flow.submit()
  assert.deepEqual(h.view.failed,['Сервер не прийняв запит (400)'])
  assert.deepEqual(h.view.closed,[])
  assert.ok(h.mic.clip,'the clip waits for a retry')
  await h.flow.submit()
  assert.equal(h.sent.length,2)
  assert.equal(h.sent[1].clip,h.sent[0].clip)
  assert.deepEqual(h.view.closed,['sent'])
  replies=[]
  const broken=harness({reply:async()=>{throw Error('offline')}})
  broken.flow.open();await broken.settle();broken.advance(2000)
  await broken.flow.submit()
  assert.deepEqual(broken.view.failed,['Не вдалося надіслати. Спробуйте ще раз'])
  assert.equal(broken.flow.sending,false)
})

test('Escape while the request is on its way does not cut it off',async()=>{
  let finish:(r:Result)=>void=()=>{}
  const h=harness({reply:()=>new Promise(r=>{finish=r})})
  h.flow.open();await h.settle();h.advance(2000)
  const done=h.flow.submit()
  await h.settle()
  assert.equal(h.flow.cancel(),false)
  finish({state:'sent'})
  await done
  assert.deepEqual(h.view.closed,['sent'])
})

test('a silent clip alone is not sent; with text it goes',async()=>{
  const h=harness({meter:()=>({peak:()=>0.001,close(){}})})
  h.flow.open();await h.settle()
  h.advance(4000)
  await h.flow.submit()
  assert.equal(h.sent.length,0)
  assert.deepEqual(h.view.said.at(-1),[silentNote,'error'])
  assert.equal(h.mic.clip?.silent,true,'the clip stays to listen to or re-record')
  assert.equal(h.flow.sending,false)
  assert.equal(h.flow.active,true)
  h.view.text='Немає лавки'
  await h.flow.submit()
  assert.equal(h.sent.length,1)
  assert.equal(h.sent[0].clip?.silent,true)
})

test('a silent clip requires text when the final recording chunk arrives',async()=>{
  const h=harness({meter:()=>({peak:()=>10**(-37/20),close(){}})})
  h.flow.open();await h.settle();h.advance(4000)
  h.view.text='Чернетка';h.view.method='text'
  const pending=h.flow.submit()
  h.view.text='   '
  await pending
  assert.equal(h.sent.length,0)
  assert.deepEqual(h.view.said.at(-1),[silentNote,'error'])
  assert.equal(h.flow.active,true)
  assert.equal(h.flow.sending,false)
  assert.ok(h.mic.clip?.silent)
})

test('text added while the recorder flushes still carries the request',async()=>{
  const h=harness({meter:()=>({peak:()=>.001,close(){}})})
  h.flow.open();await h.settle();h.advance(4000)
  const pending=h.flow.submit()
  h.view.text='  Бракує лавки  ';h.view.method='text'
  await pending
  assert.deepEqual(h.sent.map(r=>[r.text,r.method]),[['Бракує лавки','mixed']])
})

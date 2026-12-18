import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dictation,recognitionCtor,type Recognition} from '../src/voiceInput.ts'

// A scripted SpeechRecognition: tests push results, errors and ends.
class Fake implements Recognition{
  static all:Fake[]=[]
  static failStart=false
  lang='';continuous=false;interimResults=false;started=false;stopped=false;aborted=false
  onresult:Recognition['onresult']=null
  onerror:Recognition['onerror']=null
  onend:Recognition['onend']=null
  constructor(){Fake.all.push(this)}
  start(){if(Fake.failStart)throw Error('InvalidStateError');this.started=true}
  stop(){this.stopped=true;queueMicrotask(()=>this.onend?.())}
  abort(){this.aborted=true}
  say(...results:[string,boolean][]){
    const list=results.map(([transcript,isFinal])=>Object.assign([{transcript}],{isFinal}))
    this.onresult?.({resultIndex:0,results:list})
  }
}
function harness(){
  Fake.all=[];Fake.failStart=false
  const log={interim:[] as string[],final:[] as string[],state:[] as boolean[],error:[] as string[]}
  const voice=dictation(Fake,{interim:t=>log.interim.push(t),final:t=>log.final.push(t),state:s=>log.state.push(s),error:e=>log.error.push(e)})
  return {voice,log,last:()=>Fake.all.at(-1)!}
}
const tick=()=>new Promise(r=>setTimeout(r))

test('finds the standard or prefixed constructor',()=>{
  assert.equal(recognitionCtor({SpeechRecognition:Fake}),Fake)
  assert.equal(recognitionCtor({webkitSpeechRecognition:Fake}),Fake)
  assert.equal(recognitionCtor({}),undefined)
  assert.equal(recognitionCtor(undefined),undefined)
})

test('start configures continuous Ukrainian recognition and stop ends it',async()=>{
  const {voice,log,last}=harness()
  assert.equal(voice.supported,true)
  voice.toggle()
  const r=last()
  assert.deepEqual([r.lang,r.continuous,r.interimResults,r.started],['uk-UA',true,true,true])
  assert.equal(voice.listening,true)
  voice.start()
  assert.equal(Fake.all.length,1,'a second start does nothing')
  voice.toggle()
  assert.equal(r.stopped,true)
  await tick()
  assert.equal(voice.listening,false)
  assert.deepEqual(log.state,[true,false])
})

test('interim text is shown live and final phrases are handed over once',()=>{
  const {voice,log,last}=harness()
  voice.start()
  last().say(['де тут',false])
  last().say(['де тут лавка',true],['і ще',false])
  assert.deepEqual(log.interim,['де тут','і ще'])
  assert.deepEqual(log.final,['де тут лавка'])
})

test('switching language restarts recognition without dropping the listening state',async()=>{
  const {voice,log,last}=harness()
  voice.setLang('ru-RU')
  assert.equal(Fake.all.length,0,'idle switch only remembers the language')
  voice.start()
  assert.equal(last().lang,'ru-RU')
  voice.setLang('uk-UA')
  await tick()
  assert.equal(Fake.all.length,2)
  assert.equal(last().lang,'uk-UA')
  assert.equal(voice.listening,true)
  assert.deepEqual(log.state,[true])
  voice.setLang('uk-UA')
  assert.equal(Fake.all.length,2,'same language is a no-op')
})

test('unsupported browsers explain that typing still works',()=>{
  const log:string[]=[]
  const voice=dictation(undefined,{interim(){},final(){},state(){},error:e=>log.push(e)})
  assert.equal(voice.supported,false)
  voice.toggle()
  assert.equal(voice.listening,false)
  assert.match(log[0],/недоступне.*Напишіть/)
})

test('a denied microphone and other errors give a clear message and stop',async()=>{
  const {voice,log,last}=harness()
  voice.start()
  last().onerror?.({error:'not-allowed'})
  last().onend?.()
  assert.match(log.error[0],/мікрофона/)
  assert.equal(voice.listening,false)
  voice.start()
  last().onerror?.({error:'aborted'})
  assert.equal(log.error.length,1,'aborts are silent')
  last().onerror?.({error:'something-new'})
  assert.match(log.error[1],/перервано/)
  Fake.failStart=true
  voice.cancel()
  voice.start()
  assert.match(log.error[2],/мікрофон/)
  assert.equal(voice.listening,false)
})

test('cancel aborts immediately and ignores late results',()=>{
  const {voice,log,last}=harness()
  voice.start()
  const r=last()
  voice.cancel()
  assert.equal(r.aborted,true)
  assert.equal(voice.listening,false)
  r.say(['пізно',true])
  r.onend?.()
  assert.deepEqual(log.final,[])
  assert.deepEqual(log.state,[true,false])
})

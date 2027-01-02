import assert from 'node:assert/strict'
import {test} from 'node:test'
import {voiceCurve,voiceLevel} from '../src/voiceLevel.ts'
import {saveVoiceMutes,voiceMutes} from '../src/voiceMutes.ts'
import {voiceSamples} from '../src/voiceWire.ts'

test('per-speaker limiter catches the first transient, sustained overload and releases gradually',()=>{
  const loud=voiceLevel(),other=voiceLevel()
  const pcm=new Int16Array(voiceSamples),out=new Float32Array(voiceSamples)
  pcm[0]=-32768
  assert.ok(loud(pcm,out).limited)
  assert.equal(out[0],-.5)
  pcm.fill(32767)
  assert.ok(loud(pcm,out).level<=.101)
  assert.ok(out.every(v=>Math.abs(v)<.101))
  pcm.fill(2048)
  loud(pcm,out)
  assert.ok(out[0]<out.at(-1)!&&out.at(-1)!<.0625)
  for(let i=0;i<50;i++)loud(pcm,out)
  assert.ok(out[0]>.062)
  assert.equal(other(pcm,out).limited,false)
  assert.ok(out.every(v=>v===.0625))
  assert.equal(other(pcm.fill(0),out).level,0)
  assert.ok(out.every(v=>v===0))
})

test('the stereo mix remains linear for normal levels and saturates smoothly below full scale',()=>{
  const curve=voiceCurve()
  for(let i=0;i<curve.length;i++){
    assert.ok(Math.abs(curve[i])<=.75)
    if(i)assert.ok(curve[i]>=curve[i-1])
    if(Math.abs(i-1024)<=512)assert.equal(curve[i],i/1024-1)
  }
})

test('saved mutes follow only the original roster and recover from missing or broken storage',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const db=new Map<string,string>()
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem:(key:string)=>db.get(key),setItem:(key:string,value:string)=>db.set(key,value),
      removeItem:(key:string)=>db.delete(key)
    }})
    db.set('zp-voice-mutes','bad')
    assert.deepEqual(voiceMutes('a'),[])
    assert.ok(saveVoiceMutes('a',new Set(['Гість 7'])))
    assert.ok(saveVoiceMutes('b',new Set(['Гість 9'])))
    assert.deepEqual(voiceMutes('a'),['Гість 7'])
    assert.deepEqual(voiceMutes('b'),['Гість 9'])
    assert.deepEqual(voiceMutes('other'),[])
    saveVoiceMutes('a',new Set())
    assert.deepEqual(voiceMutes('a'),[])
    assert.deepEqual(voiceMutes('b'),['Гість 9'])
    Object.defineProperty(globalThis,'localStorage',{get(){throw Error('blocked')}})
    assert.equal(saveVoiceMutes('a',new Set(['Гість 7'])),false)
    assert.deepEqual(voiceMutes('a'),[])
  }finally{
    if(old)Object.defineProperty(globalThis,'localStorage',old)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../relay/city.js'
import {voiceGain,voiceSamples} from '../src/voiceWire.ts'

test('voice fades continuously to silence at 100 metres',()=>{
  assert.deepEqual([0,50,100,120].map(voiceGain),[1,.25,0,0])
})

test('only opted-in nearby players hear live audio, with identity assigned by the room',()=>{
  const room=new City(null,{CHAT:'on'})
  const pose={x:0,y:0,z:0},now=Date.now()
  const source={},received:ArrayBuffer[]=[]
  const sender={name:'Гість 123',pose,sample:now,frames:[],quiet:0}
  const listener={pose:{x:60,y:79,z:0},sample:now,frames:[]}
  const target={send:(packet:ArrayBuffer)=>received.push(packet)}
  room.peers.set(source,sender)
  room.peers.set(target,listener)
  const frame=new Int16Array(voiceSamples).fill(-42).buffer
  const talk=()=>room.receive(source,frame)
  room.receive(source,'voice:on')
  talk()
  assert.equal(received.length,0)
  room.receive(target,'voice:on')
  talk()
  assert.equal(received.length,1)
  assert.equal(new DataView(received[0]).getUint32(0),123)
  assert.deepEqual(new Int16Array(received[0],4),new Int16Array(frame))
  listener.pose.y=80
  talk()
  listener.pose.y=0
  listener.sample=now-9000
  talk()
  listener.sample=now
  sender.quiet=now+10000
  talk()
  sender.quiet=0
  room.receive(target,'voice:off')
  talk()
  assert.equal(received.length,1)
})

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

import {voiceStats} from '../src/voiceStats.ts'

test('a nearby cue requires sustained speech, opt-in and fresh poses, and carries no audio or identity',t=>{
  t.mock.timers.enable({apis:['Date'],now:10000})
  const room=new City(null,{CHAT:'on'})
  const pose={x:0,y:0,z:0},frame=new ArrayBuffer(voiceSamples*2)
  const source={send(){}},listener:string[]=[],legacy:string[]=[]
  const watch={send:(raw:string)=>listener.push(raw)}
  const peer={name:'Гість 2',pose,sample:Date.now(),frames:[],voiceV2:true}
  room.peers.set(source,{name:'Гість 1',pose,sample:Date.now(),voice:true,frames:[]})
  room.peers.set(watch,peer)
  room.peers.set({send:(raw:string)=>legacy.push(raw)},{name:'Гість 3',pose,sample:Date.now()})
  const talk=(count:number)=>{
    for(let i=0;i<count;i++){room.receive(source,frame);t.mock.timers.tick(60)}
  }
  room.receive(watch,'voice:watch')
  talk(5)
  t.mock.timers.tick(500)
  talk(7)
  assert.deepEqual(listener,[])
  peer.pose={...pose,x:100}
  talk(2)
  assert.deepEqual(listener,[])
  peer.pose=pose
  talk(4)
  assert.deepEqual(listener,['{"type":"voice-near"}'])
  assert.deepEqual(legacy,[])
})

test('four nearest speakers keep complete packets, a block frees a slot and selection resists jitter',t=>{
  t.mock.timers.enable({apis:['Date'],now:10000})
  const room=new City(null,{CHAT:'on'}),received:number[]=[]
  const watch={send:(packet:ArrayBuffer)=>received.push(new DataView(packet).getUint32(0))}
  const listener={voice:true,voiceV2:true,name:'Гість 20',pose:{x:0,y:0,z:0},sample:Date.now(),frames:[]}
  room.peers.set(watch,listener)
  const speakers=[1,2,3,10,11,12].map((x,i)=>{
    const socket={send(){}},peer={voice:true,name:'Гість '+(i+1),pose:{x,y:0,z:0},sample:Date.now(),frames:[]}
    room.peers.set(socket,peer)
    return {socket,peer}
  })
  function round(){
    received.length=0
    for(const {socket} of speakers)room.receive(socket,new ArrayBuffer(voiceSamples*2))
    t.mock.timers.tick(110)
    return received
  }
  round();round()
  assert.deepEqual(round(),[1,2,3,4])
  speakers[4].peer.pose.x=9
  round()
  assert.deepEqual(round(),[1,2,3,4])
  speakers[4].peer.pose.x=6
  round()
  assert.deepEqual(round(),[1,2,3,5])
  room.receive(watch,'voice:mute:2')
  assert.deepEqual(round(),[1,3,4,5])
  room.receive(watch,'voice:unmute:2')
  assert.deepEqual(round(),[1,2,3,5])
})

test('two-way activity requires nine frames in each direction in the same 30 second window',()=>{
  const records:unknown[]=[]
  const stats=voiceStats(data=>records.push(data))
  for(let i=0;i<9;i++)stats.frame('sent',i*60)
  for(let i=0;i<9;i++)stats.frame('played',31000+i*60)
  assert.equal(stats.data.exchange,0)
  for(let i=0;i<9;i++)stats.frame('sent',32000+i*60)
  stats.flush()
  assert.deepEqual(records,[{...stats.data,exchange:1,checkpoint:1}])
})

import {queries,voiceSummary} from './telemetrySql.mjs'
import {decode,slot} from '../src/telemetryWire.ts'

test('voice summaries count eligible runs, never sum checkpoints or sampled player IDs',()=>{
  const sql=queries.voice.sql(12)
  assert.ok(sql.includes('GROUP BY blob1, blob3, blob4'))
  assert.ok(!sql.split('FROM')[0].includes('blob1 '))
  const row={build:'game',device:'phone',v_played:40,near_s:12,v_exchange:1}
  const [summary]=voiceSummary([row,{...row,near_s:2},{...row,v_exchange:0,sampling:3}])
  assert.equal(summary.runs,3)
  assert.equal(summary.nearby,2)
  assert.equal(summary.played,3)
  assert.equal(summary.two_way_pct,50)
  assert.equal(summary.sampled,1)
  assert.equal(voiceSummary([{...row,near_s:0}])[0].two_way_pct,null)
  const run='0b9d4f2e-1111-4222-8333-444455556666'
  const point=decode({common:{run,distinct_id:run},events:[{event:'zp_voice',data:{entry:'saved',failure:'private message',name:'private name',exchange:1}}]})![0]
  assert.equal(slot('zp_voice','exchange'),'double17')
  assert.equal(point.doubles[16],1)
  assert.ok(!JSON.stringify(point).includes('private'))
})

test('a backlog after a stalled link keeps every word and the seat',t=>{
  t.mock.timers.enable({apis:['Date'],now:10000})
  const room=new City(null,{CHAT:'on'}),pose={x:0,y:0,z:0},frame=new ArrayBuffer(voiceSamples*2)
  let heard=0,closed=false
  const source={send(){},close(){closed=true}}
  room.peers.set(source,{name:'Гість 1',pose,sample:Date.now(),voice:true,frames:[]})
  room.peers.set({send(){heard++}},{name:'Гість 2',pose,sample:Date.now(),voice:true,frames:[]})
  for(let i=0;i<80;i++){room.receive(source,frame);t.mock.timers.tick(60)}
  assert.equal(heard,80)
  t.mock.timers.tick(2400)
  for(let i=0;i<40;i++)room.receive(source,frame)
  assert.equal(heard,120)
  assert.equal(closed,false)
})

test('open microphones with noise give way to a voice, and the speaker learns how many hear it',t=>{
  t.mock.timers.enable({apis:['Date'],now:10000})
  const room=new City(null,{CHAT:'on'}),received:number[]=[],told:string[]=[]
  room.peers.set({send:(packet:ArrayBuffer)=>received.push(new DataView(packet).getUint32(0))},
    {voice:true,name:'Гість 20',pose:{x:0,y:0,z:0},sample:Date.now(),frames:[]})
  const noise=new Int16Array(voiceSamples).fill(300).buffer,words=new Int16Array(voiceSamples).fill(4000).buffer
  const speakers=[1,2,3,4,30].map((x,i)=>{
    const socket={send:(raw:unknown)=>{if(i===4&&typeof raw==='string')told.push(raw)}}
    room.peers.set(socket,{voice:i===4,heardV1:i===4,name:'Гість '+(i+1),pose:{x,y:0,z:0},sample:Date.now(),frames:[]})
    return socket
  })
  for(let n=0;n<30;n++){
    received.length=0
    speakers.forEach((socket,i)=>{
      const peer=room.peers.get(socket)
      peer.voice=true
      room.receive(socket,i===4?words:noise)
      // Only the listener takes part in the count.
      peer.voice=false
    })
    for(const socket of speakers)room.peers.get(socket).voice=true
    t.mock.timers.tick(60)
  }
  assert.ok(received.includes(5))
  assert.equal(received.length,4)
  assert.ok(told.length>=1&&JSON.parse(told.at(-1)!).count>=1)
})

test('without listeners the speaker is told nobody hears',t=>{
  t.mock.timers.enable({apis:['Date'],now:10000})
  const room=new City(null,{CHAT:'on'}),told:string[]=[]
  const source={send:(raw:string)=>told.push(raw)}
  room.peers.set(source,{name:'Гість 1',heardV1:true,pose:{x:0,y:0,z:0},sample:Date.now(),voice:true,frames:[]})
  for(let i=0;i<40;i++){room.receive(source,new ArrayBuffer(voiceSamples*2));t.mock.timers.tick(60)}
  assert.deepEqual(told,['{"type":"voice-heard","count":0}'])
})

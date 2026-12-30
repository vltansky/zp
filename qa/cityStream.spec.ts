import {test} from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../relay/city.js'
import {decode} from '../src/cityWire.ts'
import * as flow from '../src/sendBudget.ts'

const pose={type:'pose',seq:1,x:0,y:1,z:0,yaw:0,model:0,jump:false}
const npc={type:'npc',seq:1,time:1,cars:[],people:[]}
const packet=(seq:number)=>JSON.stringify({...pose,seq,sent:seq*50})

test('remote interpolation gets a sender clock but invalid clocks are discarded',()=>{
  assert.deepEqual(decode(packet(1)),{...pose,sent:50})
  for(const sent of [-1,3.5,1e18,'x'])assert.deepEqual(decode(JSON.stringify({...pose,sent})),pose)
})

test('a host can stream 20 poses and five traffic snapshots in 20 frames to an older receiver',()=>{
  const room=new City(null,{CHAT:'on'}),source={},received:string[]=[]
  const peer={name:'a',stream:true,seq:0,npc:0,moves:[],crowds:[],frames:[],last:Date.now()}
  room.peers.set(source,peer)
  room.peers.set({send:(raw:string)=>received.push(JSON.parse(raw).type)},{pose,last:Date.now()})
  for(let seq=1;seq<=20;seq++){
    room.receive(source,packet(seq)+(seq%4?'':'\n'+JSON.stringify({...npc,seq})))
    room.flush()
  }
  assert.equal(peer.seq,20)
  assert.equal(peer.frames.length,20)
  assert.equal(received.filter(t=>t==='npc').length,5)
  assert.equal(received.filter(t=>t==='poses').length,20)
})

test('an invalid or unnegotiated pair cannot partially update state',()=>{
  for(const stream of [false,true])for(const extra of [packet(2),'null',JSON.stringify(npc)+'\n'+packet(3),...stream?[]:[JSON.stringify(npc)]]){
    const room=new City(null,{CHAT:'on'}),source={close(){}}
    const peer={stream,seq:0,npc:0,moves:[],crowds:[],frames:[]}
    room.peers.set(source,peer)
    room.receive(source,packet(1)+'\n'+extra)
    assert.equal(peer.seq,0)
    assert.equal(room.peers.size,0)
  }
})

test('throttle only lone walkers, resume immediately on joins and retain legacy cadence',()=>{
  assert.equal(flow.posePeriod(50,1,false),1000)
  assert.equal(flow.posePeriod(50,1,true),100)
  assert.equal(flow.posePeriod(50,2,false),50)
  assert.equal(flow.posePeriod(50,2,true),50)
  assert.equal(flow.posePeriod(210,2,true),210)
  // Company within reach decides the rate, not the size of the city.
  assert.equal(flow.posePeriod(50,150,true,0),200)
  assert.equal(flow.posePeriod(50,150,false,0),1000)
  assert.equal(flow.posePeriod(50,150,true,40),50)
  assert.equal(flow.posePeriod(50,150,true,41),100)
  assert.equal(flow.posePeriod(210,150,true,41),210)
})

test('stream budget sustains 20 Hz at 100 ms RTT and bounds the backlog during a mobile stall',()=>{
  const budget=flow.sendBudget(true),pongs:number[]=[],frames:number[]=[]
  for(let now=0;now<30000;now+=50){
    while(pongs.length&&pongs[0]<=now){pongs.shift();budget.pong(now)}
    if(!budget.free(now))continue
    const arrival=now>=10000&&now<15000?15000:now
    frames.push(arrival)
    if(budget.sent()){
      frames.push(arrival)
      budget.sent(true,now)
      pongs.push(arrival+100)
    }
  }
  assert.ok(frames.filter(t=>t<10000).length>=200)
  assert.ok(frames.filter(t=>t===15000).length<50)
  assert.ok(frames.filter(t=>t>=20000).length>=200)
  for(const t of frames)assert.ok(frames.filter(u=>u>t-10000&&u<=t).length<=320)
})

test('nearby drivers keep unevenly spaced samples while the distant map stays at two seconds',()=>{
  const room=new City(null,{CHAT:'on'}),source={},near:number[]=[],far:number[]=[]
  room.peers.set(source,{name:'a',stream:true,seq:0,npc:0,moves:[],crowds:[],frames:[],last:Date.now()})
  for(const [x,out] of [[1,near],[900,far]] as const){
    room.peers.set({send:(raw:string)=>out.push(JSON.parse(raw).list[0].seq)},{pose:{...pose,x},last:Date.now()})
  }
  // A 20 Hz driver crossing frame boundaries can send twice within 50 ms.
  const input=[5,38,104,138,204,238]
  for(let ms=1;ms<=2000;ms++){
    if(input.includes(ms))room.receive(source,packet(input.indexOf(ms)+1))
    if(ms%City.tick===0)room.flush()
    if(ms<2000)assert.equal(far.length,0)
  }
  assert.deepEqual(near,[1,2,3,4,5,6])
  assert.deepEqual(far,[6])
})

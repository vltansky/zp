import {test} from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../relay/city.js'

function setup(){
  const received:unknown[]=[],points:unknown[]=[]
  const room=new City(null,{CHAT:'on',ZP_LUNA_API_KEY:'test',ZP_EVENTS:{writeDataPoint:(p:unknown)=>points.push(p)}})
  const socket={send:(raw:string)=>received.push(JSON.parse(raw))}
  room.peers.set(socket,{name:'a',id:0,seq:0,frames:[],moves:[],chats:[]})
  const peer=room.peers.get(socket)
  const chat=(id:number,text:string)=>room.receive(socket,JSON.stringify({type:'chat',id,text}))
  const pose=(seq:number,nick:string)=>room.receive(socket,JSON.stringify({type:'pose',seq,nick,x:seq,y:0,z:0,yaw:0,jump:false,model:-1}))
  return {room,peer,socket,received,points,chat,pose}
}
const answer=(swear=0,hate=0)=>Response.json({answers:[
  {type:'predicate',name:'ukraine_hate',probability:hate},
  {type:'predicate',name:'profanity',probability:swear}
]})
const tick=()=>new Promise(resolve=>setImmediate(resolve))

test('Luna gates chat in send order, deduplicates retries and sees only text',async t=>{
  const {chat,received,points}=setup()
  const first=Promise.withResolvers<Response>()
  const calls:string[]=[]
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    assert.equal(url,'https://api.openai.com/v1/decisions')
    const body=JSON.parse(String(init.body))
    assert.equal(body.model,'gpt-6-luna')
    calls.push(body.input)
    return calls.length===1?first.promise:answer(0,.99)
  })
  chat(1,'I hate Russia')
  chat(1,'I hate Russia')
  chat(2,'I hate Ukraine')
  await tick()
  assert.deepEqual(received,[])
  first.resolve(answer())
  await tick()
  assert.deepEqual(calls,['I hate Russia','I hate Ukraine'])
  const {reportId}=received[0] as {reportId:string}
  assert.ok(reportId)
  assert.deepEqual(received,[{type:'chat',id:1,text:calls[0],name:'a',reportId},{type:'reject',id:2,reason:'moderation'}])
  assert.equal(points.length,2)
  assert.doesNotMatch(JSON.stringify(points),/hate Russia|hate Ukraine/)
})
test('poses keep moving under a guest name until the exact nickname passes',async t=>{
  const {peer,pose}=setup()
  const fetch=t.mock.method(globalThis,'fetch',async()=>answer())
  pose(1,'Sun')
  pose(2,'Sun')
  assert.equal(peer.pose.nick,undefined)
  assert.equal(peer.seq,2)
  await tick()
  pose(3,'Sun')
  assert.equal(peer.pose.nick,'Sun')
  assert.equal(fetch.mock.callCount(),1)
  fetch.mock.mockImplementation(async()=>answer(.98))
  pose(4,'Moon')
  await tick()
  pose(5,'Moon')
  assert.equal(peer.pose.nick,undefined)
  assert.equal(fetch.mock.callCount(),2)
})
test('failed decisions stay private and local profanity never reaches Luna',async t=>{
  const {chat,received}=setup()
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({answers:[]}))
  chat(1,'fuck Russia')
  chat(2,'hello')
  await tick()
  assert.equal(fetch.mock.callCount(),1)
  assert.deepEqual(received,[{type:'reject',id:1,reason:'moderation'},{type:'reject',id:2}])
})
test('disconnect while deciding cancels delivery',async t=>{
  const {chat,room,socket,received}=setup()
  t.mock.method(globalThis,'fetch',async()=>answer())
  chat(1,'hello')
  room.peers.delete(socket)
  await tick()
  assert.deepEqual(received,[])
})

test('a late approval cannot override a newer name or a mute',async t=>{
  const {pose,peer,chat,received}=setup()
  const first=Promise.withResolvers<Response>()
  t.mock.method(globalThis,'fetch',async(_url:string,init:RequestInit)=>
    JSON.parse(String(init.body)).input==='Sun'?first.promise:answer(0,.9))
  pose(1,'Sun')
  pose(2,'Moon')
  chat(1,'Sun')
  peer.quiet=Date.now()+60000
  first.resolve(answer())
  await tick()
  assert.deepEqual(received,[{type:'reject',id:1,reason:'muted'}])
  peer.quiet=0
  pose(3,'Moon')
  assert.equal(peer.pose.nick,undefined)
})

test('nickname churn is bounded and failed requests cannot publish',async t=>{
  const {pose,peer,chat,received}=setup()
  const fetch=t.mock.method(globalThis,'fetch',async()=>{throw new Error('offline')})
  for(let seq=1;seq<=6;seq++)pose(seq,'Sun'+seq)
  chat(1,'hello')
  await tick()
  assert.equal(fetch.mock.callCount(),4)
  assert.equal(peer.pose.nick,undefined)
  assert.deepEqual(received,[{type:'reject',id:1}])
})

import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../relay/city.js'
import {decode} from '../src/cityWire.ts'

const answer=(hate=0)=>Response.json({answers:[
  {type:'predicate',name:'ethnic_harassment',probability:0},
  {type:'predicate',name:'profanity',probability:0},
  {type:'predicate',name:'ukraine_hate',probability:hate}
]})

function setup(t:TestContext){
  const points:unknown[]=[],calls:{input:string,questions:{instructions:string}[]}[]=[]
  const room=new City(null,{CHAT:'on',ZP_LUNA_API_KEY:'test',ZP_EVENTS:{writeDataPoint:(p:unknown)=>points.push(p)}})
  const fetch=t.mock.method(globalThis,'fetch',async(_url:string,init:RequestInit)=>{
    calls.push(JSON.parse(String(init.body)))
    return answer()
  })
  function join(index:number){
    const events:{type:string,reportId?:string}[]=[]
    const socket={send:(raw:string)=>events.push(JSON.parse(raw))}
    const name='Гість '+index
    room.peers.set(socket,{name,id:0,source:'source'+index,since:Date.now(),frames:[],chats:[],reported:new Set()})
    const send=(event:object)=>room.receive(socket,JSON.stringify(event))
    return {events,socket,name,send}
  }
  const sender=join(1),a=join(2),b=join(3)
  async function chat(id:number,text:string){
    await sender.send({type:'chat',text,id})
    const reportId=a.events.at(-1)?.reportId
    assert.ok(reportId)
    return {type:'report',name:sender.name,reportId}
  }
  return {room,points,calls,fetch,sender,a,b,chat}
}

test('the flag selects a delivered message, even after the sender leaves, with earlier context only',async t=>{
  const {room,points,calls,sender,a,b,chat}=setup(t)
  await chat(1,'earlier')
  const report=await chat(2,'selected')
  await chat(3,'later')
  room.peers.delete(sender.socket)
  await a.send({...report,text:'forged'})
  await b.send(report)
  assert.equal(calls.length,4)
  assert.deepEqual(JSON.parse(calls[3].input),{previous:['earlier'],reported:'selected'})
  assert.match(calls[3].questions[1].instructions,/reported/)
  assert.equal(b.events.length,3)
  assert.match(JSON.stringify(points),/report/)
  assert.doesNotMatch(JSON.stringify(points),/selected|earlier|source1/)
})

test('concurrent flags recheck once and retract only the confirmed message without a new ban',async t=>{
  const {room,sender,a,b,chat,fetch}=setup(t)
  const report=await chat(1,'selected')
  const decision=Promise.withResolvers<Response>()
  fetch.mock.mockImplementation(()=>decision.promise)
  const flag=a.send(report)
  await b.send(report)
  assert.equal(fetch.mock.callCount(),2)
  decision.resolve(answer(.99))
  await flag
  assert.deepEqual(b.events.at(-1),{type:'chat-erase',items:[],reportId:report.reportId})
  assert.ok(room.peers.has(sender.socket))
  assert.equal(room.reports.banned('source1',Date.now()),false)
})

test('voice reports, forged, self and stale flags cannot submit text to the model',async t=>{
  const {a,chat,sender,fetch,room}=setup(t)
  const report=await chat(1,'hello')
  assert.equal(decode(JSON.stringify({...report,reportId:5})),null)
  await sender.send(report)
  await a.send({...report,name:'Гість 3'})
  await a.send({...report,reportId:crypto.randomUUID()})
  await a.send({type:'report',name:sender.name})
  room.recent[0].at-=31*60000
  await a.send(report)
  assert.equal(fetch.mock.callCount(),1)
})

test('a failed review keeps the line and allows a different reporter to retry',async t=>{
  const {a,b,chat,fetch}=setup(t)
  const report=await chat(1,'hello')
  fetch.mock.mockImplementationOnce(async()=>Response.json({}, {status:503}))
  await a.send(report)
  await a.send(report)
  await b.send(report)
  assert.equal(fetch.mock.callCount(),3)
  assert.equal(b.events.length,1)
})

test('a confirmed ethnic harassment report removes the selected line',async t=>{
  const {a,b,chat,fetch}=setup(t)
  const report=await chat(1,'selected')
  fetch.mock.mockImplementation(async()=>Response.json({answers:[
    {type:'predicate',name:'ethnic_harassment',probability:.98},
    {type:'predicate',name:'profanity',probability:0},
    {type:'predicate',name:'ukraine_hate',probability:0}
  ]}))
  await a.send(report)
  assert.deepEqual(b.events.at(-1),{type:'chat-erase',items:[],reportId:report.reportId})
})

import {DatabaseSync} from 'node:sqlite'
import {CityMemory} from '../relay/memory.js'
import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../relay/city.js'
import {decode} from '../src/cityWire.ts'

const answer=(hate=0)=>Response.json({answers:[
  {type:'predicate',name:'sexual_solicitation',probability:0},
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
  const report=await chat(1,'hello from the bridge')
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
  const report=await chat(1,'hello from the bridge')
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
  {type:'predicate',name:'sexual_solicitation',probability:0},
    {type:'predicate',name:'ethnic_harassment',probability:.98},
    {type:'predicate',name:'profanity',probability:0},
    {type:'predicate',name:'ukraine_hate',probability:0}
  ]}))
  await a.send(report)
  assert.deepEqual(b.events.at(-1),{type:'chat-erase',items:[],reportId:report.reportId})
})

test('a sexual solicitation report erases only the flagged line',async t=>{
  const {a,b,chat,fetch}=setup(t)
  const report=await chat(1,'selected')
  await chat(2,'later')
  fetch.mock.mockImplementation(async()=>Response.json({answers:[
    {type:'predicate',name:'sexual_solicitation',probability:.98},
    {type:'predicate',name:'ethnic_harassment',probability:0},
    {type:'predicate',name:'profanity',probability:.54},
    {type:'predicate',name:'ukraine_hate',probability:0}
  ]}))
  await a.send(report)
  assert.deepEqual(b.events.at(-1),{type:'chat-erase',items:[],reportId:report.reportId})
})

if(process.env.ZP_LUNA_LIVE==='1')test('live reports retain the interjection exception and distinguish solicitation from refusal',async()=>{
  const {reportMessage}=await import('../relay/luna.js')
  const examples=[
    ['сук тут маршрутка заскриптована чтобы подрезать','allow'],
    ['сука, как красиво','allow'],['бля','allow'],['ты сука','profanity'],
    ['пацаны а на украине есть дающие?','sexual_solicitation'],
    ['не присылай мне нюдсы','allow'],['дай мне машину','allow']
  ]
  for(const [text,expected] of examples){
    const recent=[{name:'a',text:'Їдемо разом',at:1},{name:'a',text,reportId:'probe',at:2}]
    let result=''
    const env={ZP_LUNA_API_KEY:process.env.OPENAI_API_KEY,ZP_EVENTS:{writeDataPoint:({blobs}:{blobs:string[]})=>{result=blobs[1]}}}
    await reportMessage({env,recent,broadcast(){}},{name:'b'},{name:'a',reportId:'probe'},3,100)
    assert.equal(result,expected,text)
  }
})

function persistent(t:TestContext){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const state={storage:{sql:{exec(query:string,...args:never[]){
    const rows=db.prepare(query).all(...args)
    return {toArray:()=>rows}
  }}}}
  // Recreate the object on every request. Only the SQLite file survives.
  const memory={idFromName:(name:string)=>name,get:()=>({fetch:(url:string,init:RequestInit)=>
    new CityMemory(state).fetch(new Request(url,init))})}
  const session=setup(t)
  session.room.env.MEMORY=memory
  return {...session,db}
}

test('case-insensitive approved text survives restarts with independent fixed nickname and chat lifetimes',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()})
  const {room,calls,chat,db,points}=persistent(t)
  const {approvedNick}=await import('../relay/luna.js')
  async function nick(){
    const done=Promise.withResolvers<void>()
    const peer={reviewed:undefined as {ok:boolean}|undefined}
    approvedNick({...room.env,ZP_EVENTS:{writeDataPoint:()=>done.resolve()}},peer,'Maple',Date.now(),()=>true)
    await done.promise
    await Promise.resolve()
    assert.ok(peer.reviewed?.ok)
  }
  await nick()
  await chat(1,'Maple')
  await nick()
  await chat(2,'Maple')
  assert.equal(calls.length,2)
  assert.doesNotMatch(JSON.stringify([points,db.prepare('SELECT * FROM luna').all()]),/Maple/)
  await chat(3,'maple')
  assert.equal(calls.length,2)
  const day=86400000
  t.mock.timers.tick(day)
  await chat(4,'Maple')
  await nick()
  assert.equal(calls.length,3)
  t.mock.timers.tick(29*day)
  await nick()
  assert.equal(calls.length,4)
})

test('a confirmed fresh report revokes the cached message and failed decisions never seed it',async t=>{
  const {a,chat,fetch,sender}=persistent(t)
  await chat(1,'selected')
  const report=await chat(2,'selected')
  assert.equal(fetch.mock.callCount(),1)
  fetch.mock.mockImplementationOnce(async()=>answer(.99))
  await a.send(report)
  assert.equal(a.events.at(-1)?.type,'chat-erase')
  fetch.mock.mockImplementationOnce(async()=>Response.json({},{status:403}))
  await sender.send({type:'chat',text:'selected',id:3})
  assert.equal(sender.events.at(-1)?.type,'reject')
  assert.equal(fetch.mock.callCount(),3)
})

test('quick chat and casual shortcuts still go to Luna on report',async t=>{
  const {a,chat,calls}=setup(t)
  for(const [i,text] of ['Привіт!','Thanks','бл'].entries()){
    const report=await chat(i+1,text)
    assert.equal(calls.length,i)
    await a.send(report)
    assert.equal(JSON.parse(calls[i].input).reported,text)
  }
})

test('a failed API call or missing cache cannot approve a message',async t=>{
  const {room,sender,fetch,chat}=persistent(t)
  fetch.mock.mockImplementationOnce(async()=>Response.json({},{status:503}))
  await sender.send({type:'chat',text:'Maple',id:1})
  assert.equal(sender.events.at(-1)?.type,'reject')
  await chat(2,'Maple')
  assert.equal(fetch.mock.callCount(),2)
  room.env.MEMORY.get=()=>{throw Error('down')}
  fetch.mock.mockImplementationOnce(async()=>answer(.99))
  await sender.send({type:'chat',text:'Maple',id:3})
  assert.equal(sender.events.at(-1)?.type,'reject')
  assert.equal(fetch.mock.callCount(),3)
})

test('only complete phrases bypass the model and reports still use context',async t=>{
  const {chat,calls,a,points}=persistent(t)
  await chat(1,'ПрИвЕт!!!')
  await chat(2,'бля!')
  const report=await chat(3,'Сука...')
  assert.equal(calls.length,0)
  await a.send(report)
  assert.equal(calls.length,1)
  assert.equal(JSON.parse(calls[0].input).reported,'Сука...')
  assert.doesNotMatch(JSON.stringify(points),/ПрИвЕт|бля|Сука/)
})

test('a cached violation requires high confidence and identical spelling and expires after an hour',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()})
  const {sender,fetch,chat,points}=persistent(t)
  fetch.mock.mockImplementationOnce(async()=>answer(.99))
  const send=(id:number)=>sender.send({type:'chat',id,text:'selected'})
  await send(1)
  await send(2)
  assert.equal(fetch.mock.callCount(),1)
  assert.equal(sender.events.at(-1)?.type,'reject')
  assert.match(JSON.stringify(points),/violation/)
  await chat(3,'Selected')
  t.mock.timers.tick(3600000)
  await chat(4,'selected')
  assert.equal(fetch.mock.callCount(),2)
})

test('low confidence blocks are checked again on retry',async t=>{
  const {sender,fetch,chat}=persistent(t)
  fetch.mock.mockImplementationOnce(async()=>answer(.55))
  await sender.send({type:'chat',id:1,text:'selected'})
  assert.equal(sender.events.at(-1)?.type,'reject')
  await chat(2,'selected')
  assert.equal(fetch.mock.callCount(),2)
})

test('count only the first new spelling as an extra saving',async t=>{
  const {chat,points}=persistent(t)
  await chat(1,'Maple')
  await chat(2,'maple')
  await chat(3,'maple')
  assert.deepEqual(points.map(p=>(p as {blobs:string[]}).blobs[6]),['api','case','cache'])
})

test('an expired violation requires a new decision without another approval',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()})
  const {sender,fetch,chat}=persistent(t)
  fetch.mock.mockImplementationOnce(async()=>answer(.96))
  await sender.send({type:'chat',id:1,text:'selected'})
  t.mock.timers.tick(3600000)
  await chat(2,'selected')
  assert.equal(fetch.mock.callCount(),2)
})

test('a fresh report invalidates approvals across cases without caching contextual violations',async t=>{
  const {chat,a,fetch}=persistent(t)
  await chat(1,'Maple')
  const report=await chat(2,'MAPLE')
  fetch.mock.mockImplementationOnce(async()=>answer(.99))
  await a.send(report)
  await chat(3,'Maple')
  assert.equal(fetch.mock.callCount(),3)
})

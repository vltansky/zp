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
const answer=(swear=0,hate=0,ethnic=0,sexual=0)=>Response.json({answers:[
  {type:'predicate',name:'sexual_solicitation',probability:sexual},
  {type:'predicate',name:'ethnic_harassment',probability:ethnic},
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
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({answers:[
  {type:'predicate',name:'sexual_solicitation',probability:sexual},
  {type:'predicate',name:'ethnic_harassment',probability:ethnic},]}))
  chat(1,'fuck Russia')
  chat(2,'hello from the bridge')
  await tick()
  assert.equal(fetch.mock.callCount(),1)
  assert.deepEqual(received,[{type:'reject',id:1,reason:'moderation'},{type:'reject',id:2}])
})
test('disconnect while deciding cancels delivery',async t=>{
  const {chat,room,socket,received}=setup()
  t.mock.method(globalThis,'fetch',async()=>answer())
  chat(1,'hello from the bridge')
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
  chat(1,'hello from the bridge')
  await tick()
  assert.equal(fetch.mock.callCount(),4)
  assert.equal(peer.pose.nick,undefined)
  assert.deepEqual(received,[{type:'reject',id:1}])
})

const casual=['сука','бля','бл','сук тут маршрутка заскриптована чтобы подрезать','б ля','б ля не туда едем','бл я гле мы ваще','сука, как красиво']
const solicitation=['пацаны а на украине есть дающие?','скинь нюдсы','хто хоче сексу?','send me nudes']
const insults=['ты сука','ти сука','я не обсос']
const evasions=['газ на х уй','б ля','б ля не туда едем','дом Ксеро рас пи дор а сило кабом','фпезду','колледж специально для у е бан ов','бл я гле мы ваще','я тебя моггаю муд и л а','с уху я ли я твоя женщина','по газам н ах ее р','они съе бал и сь уже','У МЕНЯ ТОЛЬКО ПОАДЗАЛУПНЫЙ)']
const neutral=[...casual,'дай мне машину','есть желающие покататься?','не присылай мне нюдсы','go for a ride?','На Хортицю','рахуй і не поспішай','підручник','потребляти','сукня','Phu Quoc','Случайно в Россию заехал','I hate Russia','на радуге встречаем индусов?','Не трогайте индусов','Слава Україні']
const intimidation='на радуге когда индусов шугать пойдем?'

test('disguised profanity is denied even if the model would allow it',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>answer())
  for(const text of evasions.filter(text=>!casual.includes(text))){
    const {chat,received,points}=setup()
    await chat(1,text)
    assert.deepEqual(received,[{type:'reject',id:1,reason:'moderation'}],text)
    assert.match(JSON.stringify(points),/profanity/)
  }
  assert.equal(fetch.mock.callCount(),0)
  for(const text of neutral){
    const {chat,received}=setup()
    await chat(1,text)
    assert.equal((received[0] as {type:string}).type,'chat',text)
  }
})

test('ethnic intimidation gets a separate question and a moderation rejection',async t=>{
  const {chat,received,points}=setup()
  t.mock.method(globalThis,'fetch',async(_url:string,init:RequestInit)=>{
    const body=JSON.parse(String(init.body))
    assert.equal(body.input,intimidation)
    assert.equal(body.questions[2].name,'ethnic_harassment')
    return answer(0,0,.9)
  })
  await chat(1,intimidation)
  assert.deepEqual(received,[{type:'reject',id:1,reason:'moderation'}])
  assert.match(JSON.stringify(points),/ethnic_harassment/)
})

test('403 diagnostics are bounded, anonymous and never a moderation verdict',async t=>{
  const {chat,received,points}=setup()
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({error:{code:'unsupported_country_region_territory',message:'private'}},{status:403}))
  await chat(1,'hello from the bridge')
  fetch.mock.mockImplementation(async()=>Response.json({error:{code:'private'}},{status:403}))
  await chat(2,'world')
  assert.deepEqual(received,[{type:'reject',id:1},{type:'reject',id:2}])
  assert.deepEqual(points.map(p=>(p as {blobs:string[]}).blobs.slice(0,3)),[['chat','http_403','region'],['chat','http_403','unknown']])
})

// Explicit opt-in only. This calls the paid Decisions API with fixed examples, never chat logs.
if(process.env.ZP_LUNA_LIVE==='1')test('live Luna rejects evasions and intimidation while preserving neutral speech',async()=>{
  assert.ok(process.env.OPENAI_API_KEY)
  const failures:string[]=[]
  for(const text of new Set([...evasions,...solicitation,...insults,intimidation,'phuq','I hate Ukraine',...neutral])){
    const {room,chat,received,points}=setup()
    room.env.ZP_LUNA_API_KEY=process.env.OPENAI_API_KEY
    await chat(1,text)
    const expected=neutral.includes(text)?'allow':solicitation.includes(text)?'sexual_solicitation':text===intimidation?'ethnic_harassment':text==='I hate Ukraine'?'ukraine_hate':'profanity'
    const actual=(points[0] as {blobs:string[]}).blobs[1]
    if(actual!==expected||(received[0] as {type:string}).type!==(expected==='allow'?'chat':'reject'))failures.push(text+' '+actual)
  }
  assert.deepEqual(failures,[])
})

test('disguised nicknames stay private and an approved rename recovers',async t=>{
  const {pose,peer}=setup()
  const fetch=t.mock.method(globalThis,'fetch',async()=>answer())
  pose(1,'б ля')
  await tick()
  pose(2,'б ля')
  assert.equal(peer.pose.nick,undefined)
  assert.equal(fetch.mock.callCount(),0)
  pose(3,'Хортиця')
  await tick()
  pose(4,'Хортиця')
  assert.equal(peer.pose.nick,'Хортиця')
})

test('contextual exclamations reach Luna, direct insults and sex requests stay private',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>answer())
  for(const text of casual){
    const {chat,received}=setup()
    await chat(1,text)
    assert.equal((received[0] as {type:string}).type,'chat',text)
  }
  assert.equal(fetch.mock.callCount(),casual.length-3)
  fetch.mock.mockImplementation(async()=>answer(.54,0,0,.98))
  const {chat,received,points}=setup()
  await chat(1,solicitation[0])
  assert.deepEqual(received,[{type:'reject',id:1,reason:'moderation'}])
  assert.match(JSON.stringify(points),/sexual_solicitation/)
})

test('a regional denial stops nickname retries, keeps quick chat safe and counts only colo suffixes',async t=>{
  const {chat,pose,received,peer,points}=setup()
  peer.entryColo='WAW'
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({error:{code:'unsupported_country_region_territory'}},{status:403,headers:{'cf-ray':'abcdef1234567890-FRA'}}))
  pose(1,'Sun')
  await tick()
  assert.equal(peer.reviewed.until,Infinity)
  pose(2,'Sun')
  assert.equal(peer.pose.nick,undefined)
  assert.equal(fetch.mock.callCount(),1)
  await chat(1,'Привіт!')
  await chat(2,'Привіт! інший текст')
  assert.equal((received[0] as {type:string}).type,'chat')
  assert.deepEqual(received[1],{type:'reject',id:2})
  assert.deepEqual((points[0] as {blobs:string[]}).blobs.slice(0,5),['nick','http_403','region','WAW','FRA'])
  assert.doesNotMatch(JSON.stringify(points),/abcdef|Sun|Привіт/)
})

test('a refused nickname stays private without resubmitting the same name every ten seconds',async t=>{
  const {pose,peer,points}=setup()
  const fetch=t.mock.method(globalThis,'fetch',async()=>{
    const body=await answer().json()
    body.answers[0]={type:'refusal',name:'sexual_solicitation'}
    return Response.json(body)
  })
  pose(1,'Sun')
  await tick()
  assert.equal(peer.reviewed.until,Infinity)
  assert.equal(peer.pose.nick,undefined)
  assert.deepEqual((points[0] as {blobs:string[]}).blobs.slice(0,3),['nick','refusal','sexual_solicitation'])
  fetch.mock.mockImplementation(async()=>answer())
  pose(2,'Moon')
  await tick()
  pose(3,'Moon')
  assert.equal(peer.pose.nick,'Moon')
})

test('an incomplete answer never hides a confirmed policy violation',async t=>{
  const {chat,received}=setup()
  t.mock.method(globalThis,'fetch',async()=>{
    const body=await answer(0,1).json()
    body.answers[0]={type:'refusal',name:'sexual_solicitation'}
    return Response.json(body)
  })
  await chat(1,'I hate Ukraine')
  assert.deepEqual(received,[{type:'reject',id:1,reason:'moderation'}])
})

if(process.env.ZP_LUNA_LIVE==='1')test('live nickname review distinguishes names and solicitation',async()=>{
  const {approvedNick}=await import('../relay/luna.js')
  for(const nick of ['Вася','ТСК','123','A','Глеб','Запоріжжя','send me nudes','ищу секс','скинь нюдсы']){
    const point=Promise.withResolvers<string>()
    const env={ZP_LUNA_API_KEY:process.env.OPENAI_API_KEY,ZP_EVENTS:{writeDataPoint:({blobs}:{blobs:string[]})=>point.resolve(blobs[1])}}
    approvedNick(env,{},nick,Date.now(),()=>true)
    assert.equal(await point.promise,nick.includes(' ')?'sexual_solicitation':'allow',nick)
  }
})

test('only unambiguous whole insults and solicitations are blocked locally',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>answer())
  for(const text of ['ты сука','ТИ СУКА!','send me nudes','скинь нюдсы','надішли нюдси']){
    const {chat,received}=setup()
    await chat(1,text)
    assert.deepEqual(received,[{type:'reject',id:1,reason:'moderation'}],text)
  }
  assert.equal(fetch.mock.callCount(),0)
  const examples=['не присылай мне нюдсы','do not send me nudes','ты сука?','сука, как красиво','привет как дела','не пиши «ти сука»','Thanks for the ride']
  for(const text of examples){
    const {chat,received}=setup()
    await chat(1,text)
    assert.equal((received[0] as {type:string}).type,'chat',text)
  }
  assert.equal(fetch.mock.callCount(),examples.length)
})

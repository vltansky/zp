import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import worker,{ChatHistory,City} from '../relay/public.js'
import {decode} from '../src/cityWire.ts'
import reader from '../relay/historyReader.js'
import {badgeClaim} from '../src/roleBadge.ts'
import {waitingRow} from '../src/chatHistoryRows.ts'

function setup(){
  const db=new DatabaseSync(':memory:')
  const history=new ChatHistory({storage:{sql:{exec(query:string,...args:unknown[]){
    const rows=db.prepare(query).all(...(args as never[])).map(r=>({...r}))
    return {toArray:()=>rows}
  }}}})
  const env={ORIGINS:'https://www.vltansky.com',CHAT:'on',CHAT_READ_HASH:createHash('sha256').update('secret').digest('hex'),
    HISTORY:{idFromName:(n:string)=>n,get:()=>({fetch:(url:string,init?:RequestInit)=>history.fetch(new Request(url,init))})}}
  const read=async(query='',headers:Record<string,string>={Authorization:'Bearer secret'})=>
    await worker.fetch(new Request('https://relay.example/chat-history'+query,{headers}),env as never) as Response
  return {env,db,read}
}
function join(room:City,name:string,pose?:object){
  const events:{type:string}[]=[],socket={send:(raw:string)=>events.push(JSON.parse(raw)),close(){}}
  room.peers.set(socket,{name,pose,id:0,frames:[],chats:[]})
  return {events,say:(id:number,text:string,view?:unknown)=>room.receive(socket,JSON.stringify({type:'chat',id,text,...(view===undefined?{}:{view})}))}
}
const settle=()=>new Promise(r=>setTimeout(r,20))

const unknown={x:null,y:null,z:null,yaw:null,pitch:null}
const location=({x,y,z,yaw,pitch}:Record<string,unknown>)=>({x,y,z,yaw,pitch})

test('delivered messages are stored once with their author; rejected ones are not',async()=>{
  const {env,read}=setup(),room=new City(null,env),a=join(room,'Гість 1',{nick:'Оля'}),b=join(room,'Гість 2')
  a.say(1,'привіт')
  a.say(1,'привіт')
  a.say(2,'смерть українцям')
  await settle()
  b.say(1,'вітаю')
  await settle()
  const {items,next}=await (await read()).json()
  assert.equal(next,null)
  assert.ok(Math.abs(items[0].at-Date.now())<5000)
  assert.deepEqual(items.map(({at:_,...m}:{at:number})=>m),[
    {id:1,city:1,room:room.roomId,name:'Гість 1',nick:'Оля',text:'привіт',...unknown},
    {id:2,city:1,room:room.roomId,name:'Гість 2',nick:null,text:'вітаю',...unknown}])
})

test('history needs the token and is closed without a configured hash',async()=>{
  const {env,read}=setup()
  for(const headers of [{},{Authorization:'Bearer wrong'},{Authorization:'secret'},{Authorization:'Bearer '+env.CHAT_READ_HASH}] as Record<string,string>[]){
    const reply=await read('',headers)
    assert.equal(reply.status,401)
    assert.equal((await reply.json()).items,undefined)
  }
  env.CHAT_READ_HASH=''
  assert.equal((await read()).status,503)
})

test('paging reaches every message',async()=>{
  const {db,read}=setup()
  const add=db.prepare("INSERT INTO messages(at,city,room,name,text) VALUES(1,1,'r','Гість 1',?)")
  for(let i=1;i<=2001;i++)add.run('м'+i)
  const sizes:number[]=[]
  let after:number|null=0
  while(after!==null){
    const page:{items:{id:number}[],next:number|null}=await (await read('?after='+after)).json()
    sizes.push(page.items.length)
    after=page.next
  }
  assert.deepEqual(sizes,[1000,1000,1])
})

test('chat still reaches players when the history is down',async t=>{
  const errors=t.mock.method(console,'error',()=>{})
  const env={CHAT:'on',HISTORY:{idFromName:()=>'',get:()=>({fetch:async()=>{throw new Error('down')}})}}
  const room=new City(null,env),a=join(room,'Гість 1'),b=join(room,'Гість 2')
  a.say(1,'привіт')
  await settle()
  assert.equal(b.events.at(-1)?.type,'chat')
  assert.equal(errors.mock.callCount(),1)
})

test('chat history stores the sender place and camera view without broadcasting them',async()=>{
  const {env,read}=setup(),room=new City(null,env)
  const pose={type:'pose',x:10.126,y:3.2,z:-20,yaw:1,model:-1,nick:'Оля'}
  const a=join(room,'Гість 1',pose),old=join(room,'Гість 2',pose),web=join(room,'Гість 3')
  a.say(1,'дивіться',[125.678,12.345,-80.111,90.04,-15.26])
  a.say(1,'дивіться',[0,0,0,0,0])
  old.say(1,'стара гра')
  web.say(1,'з вебсторінки')
  await settle()
  const {items}=await (await read()).json()
  assert.deepEqual(items.map(location),[
    {x:125.68,y:12.35,z:-80.11,yaw:90,pitch:-15.3},
    {x:10.13,y:3.2,z:-20,yaw:null,pitch:null},
    unknown
  ])
  assert.deepEqual(old.events.filter(e=>e.type==='chat'),[
    {type:'chat',id:1,text:'дивіться',name:'Гість 1'},
    {type:'chat',id:1,text:'стара гра',name:'Гість 2'},
    {type:'chat',id:1,text:'з вебсторінки',name:'Гість 3'}
  ])
  assert.deepEqual(a.events.filter(e=>e.type==='chat'),[
    {type:'chat',id:1,text:'дивіться',name:'Гість 1'},
    {type:'chat',id:1,text:'дивіться',name:'Гість 1'},
    {type:'chat',id:1,text:'стара гра',name:'Гість 2'},
    {type:'chat',id:1,text:'з вебсторінки',name:'Гість 3'}
  ])
  assert.deepEqual(decode(JSON.stringify({type:'chat',id:1,text:'межа',view:[1,2,3,360,-90]})),
    {type:'chat',id:1,text:'межа',view:{x:1,y:2,z:3,yaw:0,pitch:-90}})
})

test('invalid chat locations fall back without losing the message',async()=>{
  const {env,read}=setup(),room=new City(null,env)
  const invalid:unknown[]=[null,'here',{},[1,2,3],[50000,0,0,361,91],[0,2000,0,-1,-91],
    ['1',2,3,'4',5],[1,null,3,null,false],{x:1,y:2,z:3,yaw:4,pitch:5}]
  invalid.forEach((v,i)=>join(room,'Гість '+(i+1),i%2?{x:4,y:5,z:6}:undefined).say(1,'привіт',v))
  join(room,'Гість 20',{x:4,y:5,z:6}).say(1,'частково',[100000,0,0,270,20])
  join(room,'Гість 21').say(1,'лиш місце',[0,0,0,400,0])
  await settle()
  const {items}=await (await read()).json()
  assert.equal(items.length,invalid.length+2)
  invalid.forEach((_,i)=>assert.deepEqual(location(items[i]),i%2?{x:4,y:5,z:6,yaw:null,pitch:null}:unknown))
  assert.deepEqual(location(items.at(-2)),{x:4,y:5,z:6,yaw:270,pitch:20})
  assert.deepEqual(location(items.at(-1)),{x:0,y:0,z:0,yaw:null,pitch:null})
})

test('existing chat history gains nullable location columns and keeps its messages',async()=>{
  const db=new DatabaseSync(':memory:')
  db.exec('CREATE TABLE messages(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,city INTEGER NOT NULL,room TEXT NOT NULL,name TEXT NOT NULL,nick TEXT,text TEXT NOT NULL)')
  db.prepare("INSERT INTO messages(at,city,room,name,nick,text) VALUES(1,1,'r','Гість 1',NULL,'старе')").run()
  const state={storage:{sql:{exec(query:string,...args:unknown[]){
    const rows=db.prepare(query).all(...(args as never[])).map(r=>({...r}))
    return {toArray:()=>rows}
  }}}}
  new ChatHistory(state)
  const history=new ChatHistory(state)
  const reply=await history.fetch(new Request('https://history/',{method:'POST',body:JSON.stringify({at:2,city:1,room:'r',name:'Гість 2',text:'нове',x:1,y:2,z:3,yaw:180,pitch:10})}))
  assert.equal(reply.status,201)
  const {items}=await (await history.fetch(new Request('https://history/'))).json()
  assert.deepEqual(items,[
    {id:1,at:1,city:1,room:'r',name:'Гість 1',nick:null,text:'старе',...unknown},
    {id:2,at:2,city:1,room:'r',name:'Гість 2',nick:null,text:'нове',x:1,y:2,z:3,yaw:180,pitch:10}
  ])
})

test('admins read the whole history without player positions, others read nothing',async t=>{
  const {env,db}=setup()
  const add=db.prepare("INSERT INTO messages(at,city,room,name,nick,text,x,y,z,yaw,pitch) VALUES(1,2,'r','Гість 1','Оля',?,1,2,3,4,5)")
  for(let i=1;i<=1001;i++)add.run('м'+i)
  const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
  const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey)
  t.mock.method(globalThis,'fetch',async()=>Response.json(jwk))
  const pass=async(role:string,until=Date.now()+60000)=>role+'.'+until+'.'+Buffer.from(await crypto.subtle.sign(
    {name:'ECDSA',hash:'SHA-256'},keys.privateKey,new TextEncoder().encode(badgeClaim(role,until)))).toString('base64url')
  const ask=(query:string,badge?:string,origin='https://www.vltansky.com',method='GET')=>reader.fetch(new Request('https://history.example/'+query,
    {method,headers:{Origin:origin,...badge&&{Authorization:'Bearer '+badge}}}),{ORIGINS:env.ORIGINS,BADGE_KEY:'https://key.example',HISTORY:env.HISTORY} as never)
  const admin=await pass('admin')
  const first=await (await ask('',admin)).json()
  assert.deepEqual(first.items[0],{id:1,at:1,city:2,room:'r',name:'Гість 1',nick:'Оля',text:'м1'})
  const rest=await (await ask('?after='+first.next,admin)).json()
  assert.deepEqual([first.items.length,rest.items.length,rest.next],[1000,1,null])
  const forged=admin.slice(0,-10)+(admin.endsWith('AAAAAAAAAA')?'BBBBBBBBBB':'AAAAAAAAAA')
  for(const badge of [undefined,'secret',await pass('vip'),await pass('admin',Date.now()-1),forged])assert.equal((await ask('',badge)).status,401)
  assert.equal((await ask('',admin,'https://evil.example')).status,403)
  const preflight=await ask('',undefined,undefined,'OPTIONS')
  assert.equal(preflight.headers.get('access-control-allow-headers'),'authorization')
})

test('a stored message replaces its own live row once, and never one of another room',()=>{
  const live=[{room:'r',name:'Гість 1',text:'так'},{room:'r',name:'Гість 2',text:'так'},{room:'r',name:'Гість 1',text:'так'}]
  const m={id:1,at:1,city:1,room:'r',name:'Гість 1',nick:null,text:'так'}
  assert.equal(waitingRow(live,m),0)
  assert.equal(waitingRow(live.slice(1),m),1)
  assert.equal(waitingRow(live,{...m,room:'other'}),-1)
})

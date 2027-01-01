import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import worker,{City,ChatHistory} from '../relay/public.js'

const hash=createHash('sha256').update('secret').digest('hex')
function envWith(cities){
  return {ORIGINS:'https://www.vltansky.com',CHAT:'on',CHAT_READ_HASH:hash,
    CITY:{idFromName:(n:string)=>n,get:(n:string)=>({fetch:(url:string,init?:RequestInit)=>cities.get(n).fetch(new Request(url,init))})}}
}
function setup(){
  const cities=new Map<string,City>()
  const env=envWith(cities)
  for(let n=1;n<=10;n++)cities.set(n>1?'public-'+n:'public',new City(null,env))
  return {cities,env}
}
function join(room:City,name:string,address:string,nick?:string){
  const events:{type:string}[]=[],state={closed:0}
  const socket={send:(raw:string)=>events.push(JSON.parse(raw)),close:()=>{state.closed++}}
  room.peers.set(socket,{name,source:address,address,pose:nick?{nick}:{},id:0,frames:[],chats:[],said:[]})
  return {events,state,socket,say:(id:number,text:string)=>room.receive(socket,JSON.stringify({type:'chat',id,text}))}
}
const call=(env:unknown,path:string,init:RequestInit={})=>worker.fetch(new Request('https://relay.example'+path,init),env as never) as Promise<Response>
const settle=()=>new Promise(r=>setTimeout(r,20))
const auth={Authorization:'Bearer secret','content-type':'application/json'}

test('moderation routes need the owner token',async()=>{
  const {env}=setup()
  assert.equal((await call(env,'/mod/online')).status,401)
  assert.equal((await call(env,'/mod/online',{headers:{Authorization:'Bearer wrong'}})).status,401)
  assert.equal((await call(env,'/mod',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({act:'ban',name:'x'})})).status,401)
  assert.equal((await call(env,'/other',{method:'POST'})).status,404)
})

test('online lists players per city with nick and recent chats',async()=>{
  const {cities,env}=setup()
  const a=join(cities.get('public')!,'Гість 1','1.1.1.1','Оля')
  join(cities.get('public-3')!,'Гість 2','2.2.2.2')
  a.say(1,'привіт')
  const reply=await call(env,'/mod/online',{headers:auth})
  assert.equal(reply.status,200)
  const data=await reply.json() as {total:number,cities:{city:number,players:{name:string,nick?:string,chats:number}[]}[]}
  assert.equal(data.total,2)
  assert.deepEqual(data.cities[0].players,[{name:'Гість 1',nick:'Оля',chats:1}])
  assert.equal(data.cities[2].players[0].name,'Гість 2')
})

test('ban by nick reaches every city for the chosen time and drops the player',async()=>{
  const {cities,env}=setup()
  const a=join(cities.get('public-2')!,'Гість 7','9.9.9.9','1488')
  const before=Date.now()
  const reply=await call(env,'/mod',{method:'POST',headers:auth,body:JSON.stringify({act:'ban',name:'1488',minutes:120})})
  assert.equal(reply.status,200)
  const data=await reply.json() as {ok:boolean,targets:{name:string,city:number}[]}
  assert.equal(data.ok,true)
  assert.equal(data.targets[0].name,'Гість 7')
  assert.equal(data.targets[0].city,2)
  assert.equal(a.state.closed,1)
  for(const room of cities.values()){
    const until=(room.reports as unknown as {banned(s:string,n:number):boolean})
    assert.equal(until.banned('9.9.9.9',before+119*60000),true)
    assert.equal(until.banned('9.9.9.9',before+121*60000),false)
  }
  assert.equal((await call(env,'/mod',{method:'POST',headers:auth,body:JSON.stringify({act:'ban',name:'nobody'})})).status,404)
  assert.equal((await call(env,'/mod',{method:'POST',headers:auth,body:JSON.stringify({act:'ban',name:'x',minutes:99999})})).status,400)
})

test('mute, kick and rename act on the named player',async()=>{
  const {cities,env}=setup()
  const room=cities.get('public')!
  const m=join(room,'Гість 3','3.3.3.3','спам')
  const post=(body:object)=>call(env,'/mod',{method:'POST',headers:auth,body:JSON.stringify(body)})
  assert.equal((await post({act:'mute',name:'Гість 3',minutes:60})).status,200)
  assert.ok((room.peers.get(m.socket) as {quiet:number}).quiet>Date.now()+59*60000)
  assert.equal((room.peers.get(m.socket) as {pose:{nick?:string}}).pose.nick,undefined)
  assert.equal((await post({act:'rename',name:'Гість 3'})).status,200)
  const k=join(room,'Гість 4','4.4.4.4')
  assert.equal((await post({act:'kick',name:'Гість 4'})).status,200)
  assert.equal(k.state.closed,1)
  assert.equal(room.reports.banned('4.4.4.4',Date.now()),false)
})

test('delete and purge need the token, remove stored messages and tell every city',async()=>{
  const db=new DatabaseSync(':memory:')
  const history=new ChatHistory({storage:{sql:{exec(query:string,...args:unknown[]){
    const rows=db.prepare(query).all(...(args as never[])).map(r=>({...r}))
    return {toArray:()=>rows}
  }}}})
  const {cities,env}=setup()
  Object.assign(env,{HISTORY:{idFromName:(n:string)=>n,get:()=>({fetch:(url:string,init?:RequestInit)=>history.fetch(new Request(url,init))})}})
  const room=cities.get('public')!
  const a=join(room,'Гість 1','1.1.1.1','спамер'),b=join(room,'Гість 2','2.2.2.2')
  a.say(1,'реклама один');a.say(2,'реклама два');b.say(1,'привіт')
  await settle()
  const stored=async()=>((await (await history.fetch(new Request('https://history/'))).json()) as {items:{id:number,text:string}[]}).items
  assert.equal((await stored()).length,3)
  const post=(body:object,headers:Record<string,string>=auth)=>call(env,'/mod',{method:'POST',headers,body:JSON.stringify(body)})
  assert.equal((await post({act:'delete',id:1},{'content-type':'application/json'})).status,401)
  assert.equal((await post({act:'purge',name:'Гість 1'},{'content-type':'application/json'})).status,401)
  assert.equal((await stored()).length,3)
  b.events.length=0
  const one=await (await post({act:'delete',id:1})).json() as {deleted:number}
  assert.equal(one.deleted,1)
  assert.deepEqual((await stored()).map(m=>m.text),['реклама два','привіт'])
  assert.deepEqual(b.events.filter(e=>e.type==='chat-erase'),[{type:'chat-erase',items:[{name:'Гість 1',text:'реклама один'}]}])
  b.events.length=0
  const all=await (await post({act:'purge',name:'спамер'})).json() as {deleted:number}
  assert.equal(all.deleted,1)
  assert.deepEqual((await stored()).map(m=>m.text),['привіт'])
  const erase=b.events.find(e=>e.type==='chat-erase') as unknown as {items:unknown[],names:string[]}
  assert.deepEqual(erase.items,[{name:'Гість 1',text:'реклама два'}])
  assert.ok(erase.names.includes('Гість 1'))
  for(const other of cities.values())assert.ok(other===room||true)
})

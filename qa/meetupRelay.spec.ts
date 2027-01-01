import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import worker,{City,CityMemory} from '../relay/public.js'
import {decode} from '../src/cityWire.ts'
import {Meetups} from '../relay/meetups.js'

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
type Msg={type:string,[k:string]:unknown}
function join(room:City,name:string,address:string,nick?:string,role?:string){
  const events:Msg[]=[]
  const socket={send:(raw:string)=>events.push(JSON.parse(raw)),close:()=>{}}
  room.peers.set(socket,{name,source:address,address,pose:nick?{nick}:{},id:0,frames:[],chats:[],said:[],...role&&{role,proven:Date.now()+60000}})
  const send=(e:object)=>room.receive(socket,JSON.stringify(e))
  const last=(type:string)=>events.filter(e=>e.type===type).at(-1)
  return {events,socket,send,last}
}
const call=(env:unknown,path:string,init:RequestInit={})=>worker.fetch(new Request('https://relay.example'+path,init),env as never) as Promise<Response>
const auth={Authorization:'Bearer secret','content-type':'application/json'}
type Row={id:number,kind:string,going:number,joined?:true,mine?:true,by:string,nick?:string,start:number}

test('meetup messages are decoded strictly, without free text',()=>{
  assert.deepEqual(decode(JSON.stringify({type:'meetup',kind:'drift',wait:10,x:100,z:-200})),{type:'meetup',kind:'drift',wait:10,x:100,z:-200})
  assert.equal(decode(JSON.stringify({type:'meetup',kind:'party',wait:10,x:1,z:2})),null)
  assert.equal(decode(JSON.stringify({type:'meetup',kind:'meet',wait:5,x:1,z:2})),null)
  assert.equal(decode(JSON.stringify({type:'meetup',kind:'meet',wait:0,x:'1',z:2})),null)
  assert.deepEqual(decode(JSON.stringify({type:'meetup-join',id:3,on:true})),{type:'meetup-join',id:3,on:true})
  assert.equal(decode(JSON.stringify({type:'meetup-drop',id:-1})),null)
})

test('a meetup reaches everyone in the city, with mine and joined for the creator',()=>{
  const {cities}=setup()
  const room=cities.get('public')!
  const a=join(room,'Гість 1','1.1.1.1','Кай'),b=join(room,'Гість 2','2.2.2.2')
  a.send({type:'meetup',kind:'drift',wait:20,x:1200,z:800})
  const la=a.last('meetups') as unknown as {list:Row[],now:number}
  const lb=b.last('meetups') as unknown as {list:Row[]}
  assert.equal(la.list.length,1)
  assert.equal(la.list[0].mine,true)
  assert.equal(la.list[0].joined,true)
  assert.equal(la.list[0].nick,'Кай')
  assert.equal(la.list[0].going,1)
  assert.ok(la.list[0].start>=la.now+19*60000)
  assert.equal(lb.list[0].mine,undefined)
  assert.equal(lb.list[0].joined,undefined)
  assert.equal((lb.list[0] as unknown as {owner?:string}).owner,undefined)
  b.send({type:'meetup-join',id:la.list[0].id,on:true})
  assert.equal((a.last('meetups') as unknown as {list:Row[]}).list[0].going,2)
  assert.equal((b.last('meetups') as unknown as {list:Row[]}).list[0].joined,true)
  b.send({type:'meetup-join',id:la.list[0].id,on:false})
  assert.equal((a.last('meetups') as unknown as {list:Row[]}).list[0].going,1)
})

test('limits: one per player, cooldown, ten per city, muted players, expiry',()=>{
  const m=new Meetups()
  const now=1_000_000
  const p=(n:number,extra:object={})=>({name:'Гість '+n,source:'s'+n,...extra})
  const make=(n:number,at=now)=>m.create(p(n),{kind:'meet',wait:0,x:0,z:0},at)
  assert.ok(make(1).ok)
  assert.equal(make(1).why,'active')
  for(let n=2;n<=10;n++)assert.ok(make(n).ok)
  assert.equal(make(11).why,'full')
  assert.equal(m.create(p(12,{quiet:now+1000}),{kind:'meet',wait:0,x:0,z:0},now).why,'muted')
  // After 30 minutes the meetups expire; the creator still waits out the 15 minute cooldown... which ended earlier.
  const later=now+30*60000+1
  assert.equal(m.prune(later),true)
  assert.equal(m.list.length,0)
  assert.ok(make(1,later).ok)
  m.drop(p(1),{id:m.list[0].id},false)
  assert.equal(make(1,later+60000).why,'cooldown')
  assert.ok(make(1,later+15*60000).ok)
})

test('only the creator or an admin removes a meetup, and joins are rate limited',()=>{
  const {cities}=setup()
  const room=cities.get('public')!
  const a=join(room,'Гість 1','1.1.1.1'),b=join(room,'Гість 2','2.2.2.2'),admin=join(room,'Гість 3','3.3.3.3',undefined,'admin')
  a.send({type:'meetup',kind:'race',wait:0,x:10,z:10})
  const id=(a.last('meetups') as unknown as {list:Row[]}).list[0].id
  b.send({type:'meetup-drop',id})
  assert.equal((b.last('meetup-no') as unknown as {why:string}).why,'gone')
  assert.equal(room.meetups.list.length,1)
  for(let i=0;i<12;i++)b.send({type:'meetup-join',id,on:i%2===0})
  assert.equal((b.last('meetup-no') as unknown as {why:string}).why,'rate')
  admin.send({type:'meetup-drop',id})
  assert.equal(room.meetups.list.length,0)
  b.send({type:'meetup-join',id,on:true})
  assert.equal((b.last('meetup-no') as unknown as {why:string}).why,'gone')
})

test('the owner lists and removes meetups through /mod',async()=>{
  const {cities,env}=setup()
  const room=cities.get('public-2')!
  const a=join(room,'Гість 5','5.5.5.5','Тьомич')
  a.send({type:'meetup',kind:'column',wait:10,x:5,z:6})
  assert.equal((await call(env,'/mod/meetups')).status,401)
  const list=await (await call(env,'/mod/meetups',{headers:auth})).json() as {cities:{city:number,meetups:{id:number,nick?:string}[]}[]}
  assert.equal(list.cities[1].meetups.length,1)
  assert.equal(list.cities[1].meetups[0].nick,'Тьомич')
  const id=list.cities[1].meetups[0].id
  const gone=await call(env,'/mod',{method:'POST',headers:auth,body:JSON.stringify({act:'unmeetup',id,city:2})})
  assert.equal(gone.status,200)
  assert.equal(room.meetups.list.length,0)
  assert.equal((a.last('meetups') as unknown as {list:Row[]}).list.length,0)
  assert.equal((await call(env,'/mod',{method:'POST',headers:auth,body:JSON.stringify({act:'unmeetup',id:999})})).status,404)
  a.send({type:'meetup',kind:'rp',wait:0,x:5,z:6})
  assert.equal((a.last('meetup-no') as unknown as {why:string}).why,'cooldown')
})

test('meetups survive a relay restart through CityMemory',async()=>{
  const sql=new DatabaseSync(':memory:')
  const state={storage:{sql:{exec:(q:string,...args:unknown[])=>{
    const st=sql.prepare(q)
    const rows=st.all(...args as never[])
    return {toArray:()=>rows}
  }}}}
  const memory=new CityMemory(state as never)
  const env={MEMORY:{idFromName:(n:string)=>n,get:()=>({fetch:(url:string,init?:RequestInit)=>memory.fetch(new Request(url,init))})}}
  const list=[{id:4,kind:'drift',x:1,z:2,start:Date.now()+60000,by:'Гість 1',owner:'s1',going:['s1','s2']}]
  await memory.fetch(new Request('https://memory/',{method:'POST',body:JSON.stringify({city:'c',ops:[{op:'meetups',list}]})}))
  const past=await (await memory.fetch(new Request('https://memory/?city=c'))).json() as {meetups:unknown[]}
  assert.deepEqual(past.meetups,list)
  const m=new Meetups()
  m.restore(past.meetups)
  assert.equal(m.list.length,1)
  assert.equal(m.serial,4)
  assert.equal(m.view({name:'Гість 9',source:'s2'})[0].joined,true)
  void env
})

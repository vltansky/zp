import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {City,CityMemory} from '../relay/public.js'
import {banTime} from '../relay/rules.js'
import {revision} from '../src/cityWire.ts'

const settle=()=>new Promise(r=>setTimeout(r,20))
class Socket{
  got:Record<string,any>[]=[]
  closed?:[number,string]
  listeners=new Map<string,(e:unknown)=>void>()
  accept(){}
  send(raw:string){if(raw!=='pong')this.got.push(JSON.parse(raw))}
  close(code:number,reason:string){this.closed??=[code,reason]}
  addEventListener(type:string,run:(e:unknown)=>void){this.listeners.set(type,run)}
  say(event:object){this.listeners.get('message')!({data:JSON.stringify(event)})}
  get welcome(){return this.got.find(e=>e.type==='welcome')}
}
function setup(t:TestContext){
  const db=new DatabaseSync(':memory:')
  const store=new CityMemory({storage:{sql:{exec(query:string,...args:unknown[]){
    const rows=db.prepare(query).all(...(args as never[])).map(r=>({...r}))
    return {toArray:()=>rows}
  }}}})
  const link={down:false}
  const env={CHAT:'on',MEMORY:{idFromName:(n:string)=>n,get:()=>({fetch:async(url:string,init?:RequestInit)=>{
    if(link.down)throw new Error('down')
    return store.fetch(new Request(url,init))
  }})}}
  const rooms:City[]=[]
  // A new object with the same id is what a restart gives.
  const start=async(id='city-1')=>{
    let ready:Promise<unknown>=Promise.resolve()
    const room=new City({id:{toString:()=>id},blockConcurrencyWhile:(run:()=>Promise<unknown>)=>ready=run()},env)
    await ready
    rooms.push(room)
    return room
  }
  t.after(()=>{for(const r of rooms)clearInterval(r.timer)})
  return {db,link,start,env}
}
// Only Workers have the 101 response and the socket pair.
async function join(room:City,ip:string,{resume='',city='1',source=''}={}){
  const real=globalThis.Response,socket=new Socket()
  let status=0
  // The storage answers through the same global, so other statuses stay real.
  const fake=function(body:BodyInit|null,init?:ResponseInit){
    if(init?.status!==101)return new real(body,init)
    status=101
    return {}
  }
  Object.assign(globalThis,{WebSocketPair:class{0=new Socket();1=socket},Response:fake})
  try{const reply=await room.fetch({url:`https://relay/?stream=1&v=${revision}&resume=${resume}`,
    headers:{get:(h:string)=>h==='X-City'?city:h==='CF-Connecting-IP'?ip:h==='X-Source'?source||null:null}} as unknown as Request) as Response;status||=reply.status}
  finally{globalThis.Response=real;Reflect.deleteProperty(globalThis,'WebSocketPair')}
  return Object.assign(socket,{status})
}

test('a guest keeps the name after a restart and new guests get new numbers',async t=>{
  const {start}=setup(t),before=await start()
  const a=await join(before,'1.1.1.1'),b=await join(before,'1.1.1.2')
  await settle()
  const after=await start()
  const c=await join(after,'1.1.1.3'),again=await join(after,'1.1.1.2',{resume:b.welcome!.resume})
  assert.equal(again.welcome!.name,b.welcome!.name)
  assert.notEqual(again.welcome!.resume,b.welcome!.resume,'the key works once')
  assert.ok(![a,b].some(s=>s.welcome!.name===c.welcome!.name))
  assert.notEqual(after.roomId,before.roomId,'the client detects a restart by it')
  await settle()
  const third=await start()
  assert.notEqual((await join(third,'1.1.1.2',{resume:b.welcome!.resume})).welcome!.name,b.welcome!.name)
})

test('mutes and bans survive a restart until they end',async t=>{
  const {start,db}=setup(t),room=await start()
  room.punish('ban',await room.memory!.mark('9.9.9.9'),Date.now())
  room.punish('mute',await room.memory!.mark('8.8.8.8'),Date.now())
  await settle()
  const after=await start()
  assert.deepEqual((await join(after,'9.9.9.9')).closed,[4005,'banned'])
  const muted=await join(after,'8.8.8.8')
  assert.equal(muted.closed,undefined)
  assert.ok(after.peers.get(muted).quiet>Date.now())
  assert.equal((await join(after,'7.7.7.7')).closed,undefined)
  const kept=JSON.stringify([db.prepare('SELECT * FROM penalties').all(),db.prepare('SELECT * FROM guests').all()])
  assert.ok(!/\d+\.\d+\.\d+\.\d+/.test(kept),'no addresses on disk')
  db.prepare('UPDATE penalties SET until=until-?').run(banTime)
  assert.equal((await join(await start(),'9.9.9.9')).closed,undefined)
  assert.equal(db.prepare('SELECT count(*) n FROM penalties').get()!.n,0)
})

test('the second city takes its guests back while it is still empty after a restart',async t=>{
  const {start}=setup(t),a=await join(await start('city-2'),'1.1.1.1')
  await settle()
  const after=await start('city-2')
  assert.equal((await join(after,'1.1.1.5',{city:'2-return'})).status,503,'only known guests')
  assert.equal((await join(after,'1.1.1.1',{city:'2-return',resume:a.welcome!.resume})).welcome!.name,a.welcome!.name)
})

test('a ban reaches every city and outlives an emptied one',async t=>{
  t.mock.method(console,'error',()=>{})
  const {start,link,env}=setup(t),cities=new Map<string,City>()
  Object.assign(env,{CITY:{idFromName:(n:string)=>n,get:(n:string)=>({fetch:async(r:Request)=>cities.get(n)!.fetch(r)})}})
  const names=Array.from({length:10},(_,i)=>i?'public-'+(i+1):'public')
  // One city never got its marks, so the address must reach it as it is.
  for(const n of names){link.down=n==='public-3';cities.set(n,await start(n))}
  link.down=false
  const home=cities.get('public')!,bad=await join(home,'9.9.9.9'),loud=await join(home,'8.8.8.8')
  home.sentence('ban',home.peers.get(bad),Date.now())
  home.sentence('mute',home.peers.get(loud),Date.now())
  await settle()
  for(const [i,n] of names.entries()){
    const city=String(i+1)
    assert.deepEqual((await join(cities.get(n)!,'9.9.9.9',{city})).closed,[4005,'banned'],n)
    // An empty city is evicted. The next player starts it anew.
    if(n==='public-3')continue
    const later=await start(n)
    assert.deepEqual((await join(later,'9.9.9.9',{city})).closed,[4005,'banned'],n+' started anew')
    assert.ok(later.peers.get(await join(later,'8.8.8.8',{city})).quiet>Date.now(),n)
  }
})

test('a player cannot pass a sentence through their own headers',async t=>{
  const {start}=setup(t),room=await start()
  assert.ok((await join(room,'1.1.1.1',{source:'2.2.2.2'})).welcome)
  assert.equal([...room.peers.values()][0].address,'1.1.1.1')
})

test('any city takes its guests back while it is still empty after a restart',async t=>{
  for(const n of ['3','10']){
    const {start}=setup(t),a=await join(await start('city-'+n),'1.1.1.1',{city:n})
    await settle()
    const back=await join(await start('city-'+n),'1.1.1.1',{city:n+'-return',resume:a.welcome!.resume})
    assert.equal(back.welcome!.name,a.welcome!.name)
    assert.equal(back.welcome!.city,Number(n))
  }
})

test('the city opens and plays without its storage',async t=>{
  t.mock.method(console,'error',()=>{})
  const {start,link}=setup(t)
  link.down=true
  assert.ok((await join(await start(),'1.1.1.1')).welcome)
  link.down=false
  const room=await start()
  link.down=true
  assert.ok((await join(room,'1.1.1.2')).welcome)
  await settle()
  link.down=false
  assert.ok((await join(room,'1.1.1.3')).welcome)
})

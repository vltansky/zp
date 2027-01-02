import {test} from 'node:test'
import assert from 'node:assert/strict'
import relay,{City} from '../relay/city.js'
import {assignHosts} from '../relay/hosts.js'
import {banTime,focus,greedy,nearHost,perSource,plausible,reportAge,reports,reportsNeeded,reportWindow,sourceOf,spawnPicker} from '../relay/rules.js'
import {closeReason,decode,revision} from '../src/cityWire.ts'
import {spawnStreets} from '../src/spawnStreets.ts'
import {citySeat,keptCity} from '../src/citySeat.ts'
import {askCities,shownCities,startCity} from '../src/cityList.ts'
import {arrival} from '../src/cityServers.ts'

type Wire={type:string,cities?:true,name:string,resume:string,list:{name:string,x:number,jump:boolean}[]}
class Socket{
  got:Wire[]=[]
  closed?:[number,string]
  listeners=new Map<string,(e:unknown)=>void>()
  accept(){}
  send(raw:string){if(raw!=='pong')this.got.push(JSON.parse(raw))}
  close(code:number,reason:string){this.closed??=[code,reason]}
  addEventListener(type:string,run:(e:unknown)=>void){this.listeners.set(type,run)}
  say(event:object){this.listeners.get('message')!({data:JSON.stringify(event)})}
  of(type:string){return this.got.filter(e=>e.type===type)}
}
let last:Socket
// The 101 response and the socket pair exist only in Workers. Specs share one
// process, so the real Response must be back before any other spec needs it.
function join(room:City,ip:string,extra=''){
  const real=globalThis.Response
  Object.assign(globalThis,{WebSocketPair:class{0=new Socket();1=last=new Socket()},Response:class{}})
  try{room.fetch({url:`https://relay/?stream=1&v=${revision}${extra}`,headers:{get:()=>ip}} as unknown as Request)}
  finally{globalThis.Response=real;Reflect.deleteProperty(globalThis,'WebSocketPair')}
  return last
}
const pose=(seq:number,x:number,more={})=>({type:'pose',seq,x,y:1,z:0,yaw:0,model:0,jump:false,...more})

test('driving, a silent spell and map travel are plausible; teleports are not',()=>{
  const p:{pose?:{x:number,z:number},reach?:unknown}={}
  let now=0,x=0
  const go=(to:number,after:number,jump=false)=>{
    now+=after
    const event={x:to,z:0,jump},ok=plausible(p,event,now)
    p.pose=event;x=to
    return ok
  }
  assert.ok(go(0,0))
  for(let i=0;i<400;i++)assert.ok(go(x+60*.05,50),'60 m/s')
  // Two seconds of samples delivered at once after lost signal.
  now+=2000
  for(let i=0;i<40;i++)assert.ok(go(x+3,0),'backlog')
  assert.ok(go(9000,50,true),'map travel')
  assert.ok(!go(5000,50),'teleport')
  let bad=0
  for(let i=0;i<100;i++)if(!go(x+299,50))bad++
  assert.ok(bad>40,'steps just under the burst are caught too')
})

test('the relay marks an impossible move as a jump and removes a client that repeats it',()=>{
  const room=new City(null,{CHAT:'on'}),a=join(room,'1.1.1.1'),b=join(room,'1.1.1.2')
  b.say(pose(1,0))
  a.say(pose(1,0));a.say(pose(2,5000));a.say(pose(3,10))
  room.flush()
  assert.equal(b.of('poses').at(-1)!.list[0].jump,true)
  assert.equal(room.peers.get(a).speed,0)
  for(let seq=4;seq<=23&&!a.closed;seq++)a.say(pose(seq,seq%2?0:5000))
  assert.deepEqual(a.closed,[4004,'movement'])
  assert.equal(closeReason(4004,'movement'),'movement')
  clearInterval(room.timer)
})

test('traffic rows must surround their host',()=>{
  const car=(x:number,z:number)=>[1,x,z],man=(x:number,z:number)=>[1,x,0,z]
  const at={x:1000,z:-2000}
  assert.ok(nearHost(at,{cars:[car(1400,-2300)],people:[man(1000,-1500)]}))
  assert.ok(!nearHost(at,{cars:[car(1400,-2300),car(0,0)],people:[]}))
  assert.ok(!nearHost(at,{cars:[],people:[man(1000,2000)]}))
  assert.ok(!nearHost(undefined,{cars:[],people:[]}))
})

const peer=(name:string,x:number,more={})=>({name,managed:true,canHost:true,sample:0,pose:{x,z:0,lag:20},...more}) as
  {name:string,canHost:boolean,sample:number,pose:{x:number,z:number,lag:number},host?:{name:string},npcAt?:number}
const chosen=(list:ReturnType<typeof peer>[])=>list.map(p=>p.host?.name)

test('one host per neighbourhood: best link, stable, replaced when it leaves or falls silent',()=>{
  const a=peer('a',0,{pose:{x:0,z:0,lag:400}}),b=peer('b',50),c=peer('c',100),alone=peer('d',5000)
  const all=[a,b,c,alone]
  assert.equal(assignHosts(all,0).length,3)
  assert.deepEqual(chosen(all),['b','b','b',undefined])
  a.pose.lag=0
  assert.deepEqual(assignHosts(all,500),[],'a better link later does not move the street')
  c.pose.x=260
  assignHosts(all,1000)
  assert.deepEqual(chosen(all),['b','b','b',undefined],'a follower is kept to 220 m')
  c.pose.x=280
  assignHosts(all,1500)
  assert.deepEqual(chosen(all),['b','b',undefined,undefined])
  c.pose.x=100
  for(const p of all)p.sample=4000
  assignHosts(all,4000)
  assert.deepEqual(chosen(all),['a','a','a',undefined],'silent host is passed over')
  a.npcAt=4500
  assert.ok(assignHosts([b,c],4600).length>0)
  assert.equal(c.host,c,'the previous silent one still rests')
})

test('two neighbourhoods that meet keep the earlier host, and nobody is asked who cannot host',()=>{
  const a=peer('a',0),b=peer('b',60),c=peer('c',400),d=peer('d',460),all=[a,b,c,d]
  assignHosts(all,0)
  assert.deepEqual(chosen(all),['a','a','c','c'])
  c.pose.x=100;d.pose.x=120
  assignHosts(all,500)
  assert.deepEqual(chosen(all),['a','a','a','a'])
  const off=[peer('a',0,{canHost:false}),peer('b',50)]
  assignHosts(off,0)
  assert.deepEqual(chosen(off),['b','b'])
})

test('managed players mirror only their host, older clients still get nearby traffic',()=>{
  const room=new City(null,{CHAT:'on'})
  const a=join(room,'1.1.1.1','&host=1'),b=join(room,'1.1.1.2','&host=1'),old=join(room,'1.1.1.3')
  for(const [i,s] of [a,b,old].entries())s.say(pose(1,i*10,{host:true}))
  for(let i=0;i<20;i++)room.flush()
  const name=a.of('welcome')[0].name
  assert.equal(a.of('host')[0].name,name)
  assert.equal(b.of('host')[0].name,name)
  assert.equal(old.of('host').length,0)
  assert.ok(!('host' in b.of('poses')[0].list[0]),'the flag stays between a player and the relay')
  const npc={type:'npc',seq:1,time:1,cars:[],people:[]}
  a.say(npc);b.say(npc);old.say(npc)
  assert.deepEqual([a,b,old].map(s=>s.of('npc').length),[0,1,1])
  clearInterval(room.timer)
})

test('a dense crowd gets the nearest players every tick and the rest five times a second',()=>{
  const room=new City(null,{CHAT:'on'}),all=Array.from({length:80},(_,i)=>join(room,'1.1.1.'+i))
  const seen=new Map<string,number>()
  for(let k=1;k<=40;k++){
    all.forEach((s,i)=>s.say(pose(k,i*3)))
    // All samples arrive within one real second here, so lift the per-second limit.
    for(const p of room.peers.values())p.moves.length=0
    if(k===21)all[0].got.length=0
    room.flush()
  }
  for(const batch of all[0].of('poses'))for(const p of batch.list)seen.set(p.name,(seen.get(p.name)??0)+1)
  assert.equal(seen.size,79)
  const counts=[...seen.values()]
  assert.equal(counts.filter(n=>n===20).length,focus)
  assert.ok(counts.every(n=>n===20||n>=2&&n<=3))
  clearInterval(room.timer)
})

test('three separate sources suspend a player for half an hour',()=>{
  const r=reports()
  assert.equal(r.add('bad','a',0),false)
  assert.equal(r.add('bad','a',1),false,'one source counts once')
  assert.equal(r.add('bad','b',2),false)
  assert.equal(r.add('bad','c',reportWindow+1),false,'the first two have expired by now')
  assert.equal(r.add('bad','d',reportWindow+2),false)
  assert.equal(r.add('bad','e',reportWindow+3),true)
  assert.ok(r.banned('bad',reportWindow+4))
  assert.ok(!r.banned('bad',reportWindow+3+banTime))
  assert.equal(sourceOf('2001:db8:0:1::5'),sourceOf('2001:DB8:0:1:ffff::1'))
  assert.notEqual(sourceOf('2001:db8:0:1::5'),sourceOf('2001:db8:0:2::5'))
  assert.equal(sourceOf('1.2.3.4'),'1.2.3.4')
})

test('reports close the target, block its return and ignore newcomers and shared addresses',()=>{
  const room=new City(null,{CHAT:'on'}),bad=join(room,'9.9.9.9')
  const name=bad.of('welcome')[0].name
  const others=['1.1.1.1','1.1.1.1','1.1.1.2','1.1.1.3'].map(ip=>join(room,ip))
  const report={type:'report',name}
  assert.deepEqual(decode(JSON.stringify(report)),report)
  assert.equal(decode(JSON.stringify({...report,name:'x'})),null)
  for(const s of others)s.say(report)
  assert.equal(bad.closed,undefined,'fresh connections do not vote')
  for(const p of room.peers.values())p.since-=reportAge
  others[0].say(report);others[1].say(report);others[2].say(report)
  assert.equal(bad.closed,undefined)
  assert.equal(reportsNeeded,3)
  others[3].say(report)
  assert.deepEqual(bad.closed,[4005,'banned'])
  assert.equal(closeReason(4005,'banned'),'banned')
  assert.deepEqual(join(room,'9.9.9.9').closed,[4005,'banned'])
  clearInterval(room.timer)
})

test('a returning player keeps the name, even while the dead connection still holds a seat',()=>{
  const room=new City(null,{CHAT:'on'}),watcher=join(room,'1.1.1.2'),first=join(room,'1.1.1.1')
  const {name,resume}=first.of('welcome')[0]
  const second=join(room,'1.1.1.3','&resume='+resume)
  assert.deepEqual(first.closed,[4004,'replaced'])
  assert.equal(second.of('welcome')[0].name,name)
  assert.equal(room.peers.size,2)
  assert.deepEqual(watcher.got.slice(-2).map(e=>[e.type,e.name]),[['leave',name],['join',name]])
  assert.notEqual(join(room,'1.1.1.4','&resume='+resume).of('welcome')[0].name,name,'a key works once')
  second.listeners.get('close')?.({})
  const key=second.of('welcome')[0].resume
  assert.equal(join(room,'1.1.1.1','&resume='+key).of('welcome')[0].name,name)
  clearInterval(room.timer)
})

test('the seat key survives a reload but never reaches a duplicated tab',()=>{
  const data=new Map<string,string>()
  const store=()=>({getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>void data.set(k,v),removeItem:(k:string)=>void data.delete(k)})
  const page=()=>{
    const runs=new Map<string,()=>void>()
    const target={addEventListener:(type:string,run:()=>void)=>void runs.set(type,run)} as unknown as Window
    return {seat:citySeat(target,store),fire:(type:string)=>runs.get(type)!()}
  }
  const a=page()
  a.seat.keep('k1')
  assert.equal(page().seat.key,undefined)
  a.fire('pagehide')
  assert.equal(page().seat.key,'k1')
  assert.equal(data.size,0)
  const broken=citySeat({addEventListener(){}} as unknown as Window,()=>{throw Error('blocked')})
  broken.keep('k2')
  assert.equal(broken.key,'k2')
})

test('newcomers fill the usual street first, then the emptiest one',()=>{
  const pick=spawnPicker(),got:string[]=[]
  for(let i=0;i<72;i++)got.push(pick(spawnStreets,[],i))
  assert.ok(got.slice(0,12).every(id=>id==='april'))
  for(const s of spawnStreets)assert.equal(got.filter(id=>id===s.id).length,12,s.id)
  // Reservations of guests who never came expire.
  assert.equal(pick(spawnStreets,[],80000),'april')
  const parked=Array.from({length:12},()=>({x:spawnStreets[0].x,z:spawnStreets[0].z}))
  assert.equal(spawnPicker()(spawnStreets,parked,0),'festival')
  assert.equal(spawnPicker()(spawnStreets,parked.map(p=>({...p,x:p.x+200})),0),'april','players who drove away free the street')
})

// The worker in front of the rooms, with sockets and storage replaced.
function relayWith(rooms=new Map<string,City>()){
  const env={ORIGINS:'https://game.test',CITY:{idFromName:(name:string)=>name,get:(name:string)=>{
    const room=rooms.get(name)??new City(null,{CHAT:'on'})
    rooms.set(name,room)
    return room
  }}}
  const real=globalThis.Response
  class Reply{status:number;body:unknown;constructor(body:unknown,init:{status?:number}={}){this.body=body;this.status=init.status??200}async text(){return this.body}}
  let ip=0
  return {rooms,async ask(path:string,headers:Record<string,string>={}){
    last=undefined!
    Object.assign(globalThis,{WebSocketPair:class{0=new Socket();1=last=new Socket()},Response:Reply})
    try{
      const reply=await relay.fetch(new Request('https://relay.test/'+path,{headers:{Origin:'https://game.test',Upgrade:'websocket','CF-Connecting-IP':'10.0.'+(++ip>>8)+'.'+(ip&255),...headers}}),env as never) as unknown as Reply
      return {reply,socket:last}
    }finally{globalThis.Response=real;Reflect.deleteProperty(globalThis,'WebSocketPair')}
  },stop(){for(const r of rooms.values())clearInterval(r.timer)}}
}
const seat=(resume='')=>`?stream=1&v=${revision}&resume=${resume}`

type Admitted={city?:number;resume:string;name:string}
const cityOf=(s:Socket)=>(s.of('welcome')[0] as unknown as Admitted).city??1

test('player 201 joins a second city and returns to it',async()=>{
  const city=relayWith(),first:Socket[]=[]
  for(let i=0;i<200;i++)first.push((await city.ask(seat())).socket)
  assert.ok(first.every(s=>!s.closed&&!('city' in s.of('welcome')[0])))
  assert.equal(city.rooms.size,1,'the second city exists only when needed')
  // Only the worker says how a city is asked.
  const {socket:extra}=await city.ask(seat(),{'X-City':'2-return'})
  const welcome=extra.of('welcome')[0]
  assert.equal(cityOf(extra),2)
  assert.equal(city.rooms.get('public-2')!.peers.size,1)
  // A dropped player of the full first city takes their own seat back.
  const again=(await city.ask(seat(first[0].of('welcome')[0].resume))).socket
  assert.equal(again.of('welcome')[0].name,first[0].of('welcome')[0].name)
  assert.equal(first[0].closed?.[1],'replaced')
  // The second city is rejoined by key even after the first one has room.
  await city.ask(seat())
  first[1].listeners.get('close')!({})
  const back=(await city.ask(seat(welcome.resume))).socket.of('welcome')[0]
  assert.equal(back.name,welcome.name)
  assert.equal(city.rooms.get('public-2')!.peers.size,2)
  // Nobody is sent back to an empty second city.
  for(const s of [...city.rooms.get('public-2')!.peers.keys()] as unknown as Socket[])s.listeners.get('close')!({})
  assert.ok(!('city' in (await city.ask(seat(back.resume))).socket.of('welcome')[0]))
  // An outdated game is told so instead of being moved.
  const old=await city.ask('?v=old')
  assert.deepEqual(old.socket.closed,[4001,'version'])
  city.stop()
})

test('ten cities take 2000 players and the next one is told that all are full',async()=>{
  const city=relayWith()
  for(let n=1;n<=10;n++)for(let i=0;i<200;i++){
    const {socket}=await city.ask(seat())
    if(!i)assert.equal(cityOf(socket),n)
  }
  const counts=JSON.parse((await city.ask('cities')).reply.body as string)
  assert.deepEqual(counts,{seats:200,online:Array(10).fill(200)})
  assert.equal((await city.ask(seat())).socket.closed?.[0],4002)
  assert.equal((await city.ask(seat()+'&city=4')).socket.closed?.[0],4002)
  city.stop()
})

test('an idle player waits on the last server and returns under the same name',async()=>{
  const city=relayWith()
  await city.ask(seat())
  for(const home of [1,2]){
    const here=(await city.ask(seat()+'&city='+home)).socket,{name,resume}=here.of('welcome')[0]
    await city.ask(seat()+'&city='+home)
    here.listeners.get('close')!({})
    const away=(await city.ask(seat()+'&city=10')).socket
    assert.equal(cityOf(away),10)
    away.listeners.get('close')!({})
    const back=(await city.ask(seat(resume)+'&city='+home)).socket
    assert.deepEqual([cityOf(back),back.of('welcome')[0].name],[home,name])
  }
  city.stop()
})

test('a player chooses a city, and a full one gives way to the first with room',async()=>{
  const city=relayWith()
  const third=(await city.ask(seat()+'&city=3')).socket
  assert.equal(cityOf(third),3)
  assert.equal(third.of('welcome')[0].cities,true)
  const key=third.of('welcome')[0].resume
  for(let i=1;i<200;i++)await city.ask(seat()+'&city=3')
  assert.equal(cityOf((await city.ask(seat()+'&city=3')).socket),1)
  // The seat key wins over the choice, so a reconnect keeps the name.
  const back=(await city.ask(seat(key)+'&city=5')).socket
  assert.equal(back.of('welcome')[0].name,third.of('welcome')[0].name)
  for(const bad of ['0','11','-1','x','3.5',''])assert.equal(cityOf((await city.ask(seat()+'&city='+bad)).socket),1,bad)
  // A client cannot pass for the worker and punish or count.
  assert.equal(cityOf((await city.ask(seat(),{'X-City':'ban','X-Source':'10.0.0.1'})).socket),1)
  city.stop()
})

test('removal and a chat ban follow the player to every other city',async()=>{
  const asked:string[]=[]
  const rooms=new Map<string,City>()
  const env={CHAT:'on',CITY:{idFromName:(name:string)=>name,get:(name:string)=>{
    const room=rooms.get(name)??new City(null,env as never)
    rooms.set(name,room)
    return {fetch:async(r:Request)=>{asked.push(name);return room.fetch(r)}}
  }}}
  const from=env.CITY.get('public-2')&&rooms.get('public-2')!
  from.city=2
  from.sentence('ban',{source:'10.0.0.9',address:'10.0.0.9'},Date.now())
  from.sentence('mute',{source:'10.0.0.8',address:'10.0.0.8'},Date.now())
  await new Promise(r=>setTimeout(r))
  assert.equal(asked.length,18)
  assert.ok(!asked.includes('public-2'))
  for(const [name,room] of rooms){
    assert.ok(room.reports.banned('10.0.0.9',Date.now()),name)
    assert.ok(room.mutes.get('10.0.0.8')!>Date.now(),name)
  }
  for(const r of rooms.values())clearInterval(r.timer)
})

test('the server list shows cities with players and the own one, never an empty one',()=>{
  assert.deepEqual(shownCities([200,163,68,0,0,0,0,0,0,0],2),[1,2,3])
  assert.deepEqual(shownCities([0,0,5,0,0],1),[1,3])
  assert.deepEqual(shownCities([1,0,0,2],1),[1,4])
  assert.deepEqual(shownCities([190,0,0,0,0,0,0,0,0,30],1),[1],'the waiting server is not offered')
  assert.deepEqual(shownCities([190,0,0,0,0,0,0,0,0,30],10),[1,10])
  assert.equal(arrival(2,163),'Ви на сервері 2, зараз 163 гравці.')
  assert.equal(arrival(1,5,3),'Сервер 3 заповнений, ви на сервері 1, зараз 5 гравців.')
})

test('a spawn is given only to the game and needs no socket',async()=>{
  const city=relayWith(),{reply}=await city.ask('spawn')
  assert.deepEqual(JSON.parse(reply.body as string),{spot:'april'})
  assert.equal((await city.ask('spawn',{Origin:'https://elsewhere.test'})).reply.status,403)
  assert.equal(city.rooms.get('public')!.peers.size,0)
  assert.equal((await city.ask('cities',{Origin:'https://elsewhere.test'})).reply.status,403)
  assert.equal((await city.ask('spawn?city=3')).reply.status,200)
  assert.ok(city.rooms.has('public-3'))
  city.stop()
})

test('the lobby starts on the wanted server while it has room, or the first one with people and room',async()=>{
  const start=(online:number[],wanted?:number)=>startCity({seats:200,online},wanted)
  assert.equal(start([12,3,0]),1)
  assert.equal(start([200,3,0]),2)
  assert.equal(start([200,200,5]),3)
  assert.equal(start([0,3,0]),2)
  assert.equal(start([12,3,0],2),2)
  assert.equal(start([12,200,0],2),1)
  assert.equal(start([0,0,0]),undefined)
  const asked=(body:unknown)=>askCities('wss://relay.test/',async url=>{
    assert.equal(String(url),'https://relay.test/cities')
    return new Response(JSON.stringify(body))
  })
  assert.deepEqual(await asked({seats:200,online:[1,0]}),{seats:200,online:[1,0]})
  assert.equal(await asked({seats:200,online:'many'}),undefined)
  const kept=(key:string|null)=>keptCity(()=>({getItem:()=>key,setItem(){},removeItem(){}}))
  assert.deepEqual([kept(null),kept('abc'),kept('3-abc'),kept('10-abc')],[undefined,1,3,10])
})

test('the relay checks the site with ETag and broadcasts release updates to the room',async()=>{
  const room=new City(null,{CHAT:'on',RELEASE_URL:'https://www.vltansky.com/zp/'})
  let calls=0,seenEtag:string|undefined
  const reply=(status:number,body='',etag?:string)=>async(_url:unknown,init?:RequestInit)=>{
    calls++
    seenEtag=(init?.headers as Record<string,string>|undefined)?.['If-None-Match']
    return new Response(status===304?null:body,{status,headers:etag?{etag}:undefined})
  }
  await room.checkRelease(reply(200,'<script type="module" src="/zp/assets/index-AAA11111.js"></script>','"v1"'))
  assert.equal(room.releaseScript,'assets/index-AAA11111.js')
  const a=join(room,'1.1.1.1')
  assert.equal((a.of('welcome')[0] as unknown as {release?:string}).release,'assets/index-AAA11111.js')
  // Unchanged 304 sends If-None-Match and broadcasts nothing.
  await room.checkRelease(reply(304))
  assert.equal(seenEtag,'"v1"')
  assert.equal(a.of('release').length,0)
  // A new build hash broadcasts once to everyone in the room.
  await room.checkRelease(reply(200,'<script type="module" src="/zp/assets/index-BBB22222.js"></script>','"v2"'))
  assert.deepEqual(a.of('release'),[{type:'release',script:'assets/index-BBB22222.js'}])
  assert.equal(calls,3)
  room.drop(a,'test')
})

test('one address cannot fill a city or push others out of it',t=>{
  t.mock.timers.enable({apis:['Date','setInterval'],now:Date.now()})
  const room=new City(null,{CHAT:'on'}),friend=join(room,'5.5.5.5')
  const crowd=Array.from({length:60},(_,i)=>{if(i%20===0)t.mock.timers.setTime(Date.now()+60001);friend.say(pose(i+1,0));return join(room,'6.6.6.6')})
  assert.equal(crowd.filter(s=>!s.closed).length,perSource)
  assert.deepEqual(crowd.at(-1)!.closed,[4003,'busy'])
  assert.ok(!join(room,'7.7.7.7').closed,'others still enter')
  // Somebody already inside returns to their own place.
  assert.ok(!join(room,'6.6.6.6','&resume='+crowd[0].of('welcome')[0].resume).closed)
  // The whole city is over its budget: only whoever floods it leaves.
  room.room={start:Date.now(),count:200*32}
  const loud=crowd[1]
  for(let i=0;i<=greedy;i++)loud.listeners.get('message')!({data:'ping'})
  friend.say(pose(100,0))
  assert.deepEqual(loud.closed,[4004,'room_rate'])
  assert.equal(friend.closed,undefined)
  clearInterval((room as unknown as {timer:ReturnType<typeof setInterval>}).timer)
})

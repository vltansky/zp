import {test} from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../relay/city.js'
import {assignHosts} from '../relay/hosts.js'
import {banTime,focus,nearHost,plausible,reportAge,reports,reportsNeeded,reportWindow,sourceOf} from '../relay/rules.js'
import {closeReason,decode,revision} from '../src/cityWire.ts'
import {citySeat} from '../src/citySeat.ts'

type Wire={type:string,name:string,resume:string,list:{name:string,x:number,jump:boolean}[]}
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

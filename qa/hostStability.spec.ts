import {test} from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../relay/city.js'
import {revision} from '../src/cityWire.ts'
import {canLead} from '../src/hostPace.ts'
import {posePeriod,stillPeriod} from '../src/sendBudget.ts'

// The real relay room under a simulated clock, with players that send what
// src/multiplayer.ts sends: a pose per cadence while something changes, one
// repeat after that, then one every `stillPeriod`; five traffic snapshots a
// second from whoever the relay appointed; a ping every 10 s from a worker,
// which goes on in a hidden tab.
type Wire={type:string,name?:string,resume:string}
const tick=25,pings=10000,snapshots=200,live=1500
class Socket{
  closed=false
  listeners=new Map<string,(e:unknown)=>void>()
  hear:(e:Wire)=>void=()=>{}
  accept(){}
  send(raw:string){if(raw!=='pong')this.hear(JSON.parse(raw))}
  close(){this.closed=true}
  addEventListener(type:string,run:(e:unknown)=>void){this.listeners.set(type,run)}
}
function dial(room:City,ip:string,extra:string){
  const real=globalThis.Response
  let socket!:Socket
  Object.assign(globalThis,{WebSocketPair:class{0=new Socket();1=socket=new Socket()},Response:class{}})
  try{room.fetch({url:`https://relay/?stream=1&host=1&v=${revision}${extra}`,headers:{get:(name:string)=>name==='X-City'?null:ip}} as unknown as Request)}
  finally{globalThis.Response=real;Reflect.deleteProperty(globalThis,'WebSocketPair')}
  return socket
}

class Player{
  name='';key='';assigned?:string
  // Whose snapshots this player last saw, and when.
  heard=new Map<string,number>()
  hidden=false;frozen=false;paused=false;farewell=true;speed=0
  // Own traffic is dropped while following and comes back a moment after.
  seeded=true
  // A quiet street has no car to pick up, so its traffic fills over several frames.
  filling=0
  private filled=0
  // Older games did not offer to lead while they followed.
  current=true
  sent={frames:0,bytes:0}
  socket!:Socket
  private previous='';private still=0;private last=0;private next=0;private npcAt=0;private pinged=0;private seq=0;private npc=0
  town:Town;index:number;x:number
  constructor(town:Town,index:number,x:number){this.town=town;this.index=index;this.x=x;this.connect()}
  connect(){
    // `welcome` arrives while the room is still accepting the socket.
    const wire=Socket.prototype.send,mine=(e:Wire)=>this.hear(e)
    Socket.prototype.send=function(raw){if(JSON.parse(raw).type==='welcome')this.hear=mine;wire.call(this,raw)}
    try{this.socket=dial(this.town.room,'10.0.0.'+this.index,this.key&&'&resume='+this.key)}
    finally{Socket.prototype.send=wire}
    this.assigned=undefined;this.previous='';this.seq=this.npc=0
    clearInterval(this.town.room.timer)
  }
  hear(e:Wire){
    if(e.type==='welcome'){this.name=e.name!;this.key=e.resume}
    else if(e.type==='npc')this.heard.set(e.name!,this.town.now)
    else if(e.type==='host'){this.assigned=e.name;this.town.changes.push({at:this.town.now,who:this.name,host:e.name})}
  }
  post(...events:object[]){
    if(this.socket.closed)return
    const data=events.map(e=>JSON.stringify(e)).join('\n')
    this.sent.frames++;this.sent.bytes+=data.length
    this.socket.listeners.get('message')!({data})
  }
  pose(host:boolean){return {type:'pose',...host&&{host:true},x:this.x,y:1,z:0,yaw:0,model:0,seq:++this.seq,jump:false}}
  hide(){
    this.hidden=true
    // Current clients say so at once. Older ones just stop drawing.
    if(this.farewell)this.post(this.pose(false))
    this.previous=''
  }
  leave(){this.socket.listeners.get('close')!({})}
  frame(now:number){
    this.x+=this.speed*tick/1000
    if(now-this.pinged>=pings&&!this.socket.closed){this.pinged=now;this.socket.listeners.get('message')!({data:'ping'})}
    if(this.hidden||this.frozen)return
    const following=this.street!==this.name
    const able=canLead({fit:true,hidden:false,traffic:true,ready:this.seeded,following:following&&this.current,leading:this.current&&this.assigned===this.name,paused:this.paused,flying:false,riding:false})
    const events:object[]=[],cadence=posePeriod(50,this.town.players.length,!!this.speed,1)
    if(now>=this.next){
      this.next=now+cadence
      const key=this.x+' '+able
      this.still=key===this.previous?this.still+1:0
      if(this.still<2||now-this.last>stillPeriod){events.push(this.pose(able));this.previous=key;this.last=now}
    }
    if(this.assigned===this.name&&this.seeded&&!this.paused&&now-this.npcAt>=snapshots){
      this.npcAt=now
      events.push({type:'npc',seq:++this.npc,time:now/1000,cars:[],people:[]})
    }
    if(events.length)this.post(...events)
    if(following)this.filled=now+this.filling
    this.seeded=!following&&now>=this.filled
  }
  // The street this player sees: their own, or somebody else's that is arriving.
  get street(){
    const h=this.assigned
    return h&&h!==this.name&&this.town.now-(this.heard.get(h)??-Infinity)<live?h:this.name
  }
}
class Town{
  now=1_000_000
  room=new City(null,{CHAT:'on'})
  players:Player[]=[]
  changes:{at:number,who:string,host?:string}[]=[]
  add(x:number){const p=new Player(this,this.players.length+1,x);this.players.push(p);return p}
  run(seconds:number,until?:()=>boolean){
    const real=Date.now,start=this.now
    Date.now=()=>this.now
    try{
      while(this.now-start<seconds*1000){
        this.now+=tick
        // Nobody's picture is in step with anybody else's.
        for(const p of this.players)p.frame(this.now+p.index*7)
        this.room.flush()
        if(until?.())break
      }
    }finally{Date.now=real}
    return this.now-start
  }
  // One change tells several players, all in the same tick.
  handovers(since:number){return new Set(this.changes.filter(c=>c.at>since).map(c=>c.at)).size}
}
function town(...xs:number[]){
  const t=new Town(),real=Date.now
  Date.now=()=>t.now
  try{for(const x of xs)t.add(x)}finally{Date.now=real}
  return t
}
const minute=(t:Town)=>{t.run(3);const from=t.now;t.run(60);return t.handovers(from)}

test('people who stand still keep the host they have',()=>{
  for(const count of [2,3,8])
    assert.equal(minute(town(...Array.from({length:count},(_,i)=>i*10))),0,count+' standing players')
  // Tabs opened before the update stay for hours.
  const t=town(0,10,20)
  for(const p of t.players)p.current=p.farewell=false
  assert.equal(minute(t),0,'older games')
})

test('a standing host keeps moving followers, and a moving host standing ones',()=>{
  for(const mover of [0,1]){
    const t=town(0,10,20)
    t.players[mover].speed=1
    assert.equal(minute(t),0,'mover '+mover)
  }
  const t=town(0,10)
  for(const p of t.players)p.speed=1
  assert.equal(minute(t),0,'both move')
})

// Until somebody else's traffic reaches everybody who stays.
function failover(t:Town,lose:(host:Player)=>void){
  t.run(33)
  const host=t.players.find(p=>p.assigned===p.name)!
  assert.ok(host,'there is a host')
  const rest=t.players.filter(p=>p!==host),from=t.now
  lose(host)
  const ms=t.run(20,()=>{
    const next=rest.find(p=>p.assigned===p.name)
    return !!next&&next!==host&&rest.every(p=>p===next||p.street===next.name)
  })
  const changes=t.changes.filter(c=>c.at>from).length
  assert.ok(changes,'somebody took over')
  return {ms}
}

test('a lost host is replaced quickly even among people who stand still',()=>{
  const cases:[string,(p:Player)=>void,number][]=[
    ['disconnected',p=>p.leave(),800],
    ['hidden',p=>p.hide(),800],
    ['hidden, older game',p=>{p.farewell=false;p.hide()},3300],
    ['frozen',p=>{p.frozen=true},3300],
    ['paused or flying',p=>{p.paused=true},800],
  ]
  for(const [name,lose,most] of cases)for(const count of [3,6]){
    const {ms}=failover(town(...Array.from({length:count},(_,i)=>i*10)),lose)
    assert.ok(ms<=most,`${name}, ${count} players: ${ms} ms`)
  }
})

test('the street changes hands once, even when the new host needs a second to fill it',()=>{
  const t=town(0,10,20,30)
  for(const p of t.players)p.filling=1000
  t.run(33)
  const from=t.now
  t.players.find(p=>p.assigned===p.name)!.leave()
  t.run(30)
  assert.equal(t.handovers(from),1)
})

test('the last one in sight takes the street over from a lost host',()=>{
  const t=town(0,10)
  t.run(33)
  const host=t.players.find(p=>p.assigned===p.name)!,other=t.players.find(p=>p!==host)!
  const from=t.now
  host.hide()
  t.run(20,()=>other.assigned===other.name)
  assert.ok(t.now-from<=600)
  // Coming back does not take the street away again.
  const back=t.now
  host.hidden=false
  t.run(60)
  assert.equal(t.handovers(back),0)
  assert.equal(other.assigned,other.name)
})

test('a tab hidden before the election is not chosen, or is passed over at once',()=>{
  const t=town(0,10,20)
  t.run(33)
  const host=t.players.find(p=>p.assigned===p.name)!,[next,other]=t.players.filter(p=>p!==host)
  next.hide()
  t.run(1)
  const from=t.now
  host.leave()
  t.run(20,()=>other.assigned===other.name)
  assert.ok(t.now-from<=600)
  assert.ok(!t.changes.some(c=>c.at>from&&c.host===next.name))
})

test('a host that reconnects follows whoever took over',()=>{
  const t=town(0,10,20)
  t.run(33)
  const host=t.players.find(p=>p.assigned===p.name)!,name=host.name
  host.leave()
  t.run(1)
  const real=Date.now
  Date.now=()=>t.now
  try{host.connect()}finally{Date.now=real}
  assert.equal(host.name,name)
  t.run(2)
  const settled=t.now
  assert.notEqual(host.assigned,host.name)
  assert.equal(host.street,host.assigned)
  t.run(60)
  assert.equal(t.handovers(settled),0)
})

test('the relay reports one point a minute: changes by reason and how long a street stood',()=>{
  const t=town(0,10,20),points:{indexes:string[],blobs:string[],doubles:number[]}[]=[]
  t.room.env={ZP_EVENTS:{writeDataPoint:(p:typeof points[number])=>points.push(p)}}
  t.run(33)
  t.players.find(p=>p.assigned===p.name)!.leave()
  t.run(30)
  assert.equal(points.length,1)
  const [{indexes,blobs,doubles}]=points,[left,unable,silent,met,kept,hosted,followed,gaps,gap,worst]=doubles
  assert.deepEqual([indexes,blobs],[['zp_hosts'],['1']])
  assert.deepEqual([left,unable,silent,met],[1,0,0,0])
  assert.ok(kept>=10&&kept<=13,'streets the old 3 s rule would have taken away: '+kept)
  assert.ok(hosted>=58&&followed>hosted)
  assert.equal(gaps,1)
  assert.ok(gap===worst&&gap>0&&gap<=800)
})

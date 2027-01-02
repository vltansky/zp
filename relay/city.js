import {routeVoice,voiceControl} from './voice.js'
import {voiceSamples} from '../src/voiceWire.ts'
import {overlappingCars,staleCar} from '../src/driveGhost.ts'
import {cooldown,countdown,galaWindow,launchReach,launchStand,launcherCooldown,overlapsGala,roomCooldown,showDuration} from '../src/newYear/showPlan.ts'
import {accepts,needsWork,contactDistance,damageKey,mode,repairs,secondary} from '../src/streetDamage.ts'
import {cities,citiesPath,cityNumber,decode,revision,dropReason} from '../src/cityWire.ts'
import {spawnPath,spawnStreets} from '../src/spawnStreets.ts'
import {blockedChat,blockedMessage,sharesContact} from '../src/chatFilter.ts'
import {approvedNick,reportMessage,reviewChat} from './luna.js'
import {assignHosts} from './hosts.js'
import {HostStats} from './hostStats.js'
import {banTime,focus,greedy,nearHost,perSource,plausible,repeated,reportAge,reports,sourceOf,spawnPicker} from './rules.js'
import {classicFinish,withoutVip,needsVip} from '../src/finishCodes.ts'
import {badgeCheck} from './badge.js'
import {changeRequests,path} from './requests.js'
import {chatHistory,chatLocation,historyPath,record} from './history.js'
import {modPaths,moderate} from './mod.js'
import {recall} from './memory.js'
import {isMeetup,Meetups} from './meetups.js'
import {defaultWatch,watched} from './watch.js'
import {Rally} from './rally.js'
import {Football} from './football.js'
import {Paintball} from './paintball.js'
export {Requests} from './requests.js'
export {ChatHistory} from './history.js'
export {CityMemory} from './memory.js'

// Ten equal cities. A player starts in the first one with room and may choose
// another. Its number travels as `X-City`, which is always set here, so a client
// cannot claim to be a relay. 503 means "not in this one" and is never shown to a player.
const cityOf=(env,n)=>env.CITY.get(env.CITY.idFromName(n>1?'public-'+n:'public'))
const numbers=Array.from({length:cities},(_,i)=>i+1)
// A resume key names its city, the first one has no prefix.
const prefixOf=n=>n>1?n+'-':''
const listed=n=>n>=1&&n<=cities?n:undefined
async function admit(request,env){
  const ask=(n,how='')=>{
    const forwarded=new Request(request)
    forwarded.headers.set('X-City',n+how)
    // Only the ingress Worker can supply this code. It is not the Durable Object location.
    forwarded.headers.set('X-Entry-Colo',request.cf?.colo??'')
    return cityOf(env,n).fetch(forwarded)
  }
  const params=new URL(request.url).searchParams
  // A dropped guest goes back to the people they left there.
  const left=listed(Number(/^(\d{1,2})-/.exec(params.get('resume')??'')?.[1]))
  if(left){
    const back=await ask(left,'-return')
    if(back.status!==503)return back
  }
  const chosen=cityNumber(params)
  const order=chosen?[chosen,...numbers.filter(n=>n!==chosen)]:numbers
  for(const n of order.slice(0,-1)){
    const reply=await ask(n)
    if(reply.status!==503)return reply
  }
  // Nobody is left to ask, so this one tells the player that all are full.
  return ask(order.at(-1),'-last')
}
const cors=request=>({'content-type':'application/json','cache-control':'no-store',
  'access-control-allow-origin':request.headers.get('Origin'),vary:'Origin'})
// Every open server list asks again every few seconds. They share one count.
const countTime=5000
let counted={at:-Infinity,online:[]}
async function list(request,env){
  const now=Date.now()
  if(now-counted.at>=countTime){
    const online=await Promise.all(numbers.map(async n=>
      Number(await (await cityOf(env,n).fetch(new Request('https://city/',{headers:{'X-City':'count'}}))).text())))
    counted={at:now,online}
  }
  return new Response(JSON.stringify({seats,online:counted.online}),{headers:cors(request)})
}
async function spawn(request,env){
  const reply=await admit(request,env)
  return new Response(reply.body,{status:reply.status,headers:cors(request)})
}

export default {
  fetch(request,env){
    // Plain HTTP with CORS for the static site. The socket rule below stays exact.
    if(new URL(request.url).pathname===path)return changeRequests(request,env)
    if(new URL(request.url).pathname===historyPath)return chatHistory(request,env)
    if(modPaths.includes(new URL(request.url).pathname))return moderate(request,env)
    if(!env.ORIGINS.split(',').includes(request.headers.get('Origin')))return new Response(null,{status:403})
    if(new URL(request.url).pathname==='/'+spawnPath)return spawn(request,env)
    if(new URL(request.url).pathname==='/'+citiesPath)return list(request,env)
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426})
    return admit(request,env)
  }
}

// Each socket gets one pose batch per tick with
// only the players near it, so outbound traffic grows with local density, not
// with the square of the roster.
// This many fit even in one place, 69% of a core. Three hundred together took
// 94% (qa/cityLoad.mjs). More players need more cities, not more seats.
const seats=200
// A 20 Hz car can cross a frame boundary and send twice within 50 ms.
// Half-period batches keep both samples without increasing the send budget.
const poseTick=25
// Near players arrive every tick. Farther ones refresh every 2 s so a player
// approaching from across the city already has a pose. Followers keep a host
// out to 220 m, so traffic snapshots reach a little farther.
const near=300,farTicks=2000/poseTick,crowdReach=260
const midTicks=200/poseTick,choiceTicks=500/poseTick,scoreTicks=10000/poseTick,rallyTicks=100/poseTick,releaseTicks=90000/poseTick
const releasePattern=/assets\/index-[\w-]+\.js/
// A name outlives its connection this long, so a dropped player returns as themselves.
const nameTime=600000,nameLimit=2000,recentChat=1800000
const keyOfPeer=p=>p.name
const close=(a,b,reach)=>!!a&&!!b&&Math.hypot(a.x-b.x,a.z-b.z)<reach

// One in-memory roster. After a restart everyone reconnects, and CityMemory
// gives back names, mutes and bans. Damage, reports, the fireworks and a rally are lost.
const legacy=new Set(['lamp','tree','sign','bench','board','hedge','bin','fence'])
const supports=(p,hit)=>p.damage===2||p.damage===1&&legacy.has(hit.kind)
export class City {
  static get tick(){return poseTick}
  peers=new Map()
  joins=new Map()
  launchers=new Map()
  damage=new Map()
  show=undefined
  rally=new Rally(this)
  football=new Football(this)
  paintball=new Paintball(this)
  hostStats=new HostStats()
  damageEvent(event){
    const raw=JSON.stringify(event)
    for(const [socket,p] of this.peers)if(event.type==='repair'?p.damage:supports(p,event))this.send(socket,raw)
  }
  // Fixed one-second window. A shifting array would cost O(n) per frame at a full room.
  room={start:0,count:0}
  // Guest numbers can be reused only after a restart. Scope client mutes to this roster.
  roomId=crypto.randomUUID()
  // Which of the cities this is. Known from the first join.
  city=1
  serial=0
  reports=reports()
  meetups=new Meetups()
  watch=defaultWatch
  watchRevision=0
  // Sources an admin silenced. Applied when they return, not to others already here.
  mutes=new Map()
  pickSpawn=spawnPicker()
  // Resume key to guest name. The key is known only to its own browser tab.
  names=new Map()
  // Until then guests cut off by a restart may return to a city that is still empty.
  regather=0
  ticks=0
  releaseScript=undefined
  releaseEtag=undefined
  releaseChecking=false
  async checkRelease(request=fetch){
    const url=this.env?.RELEASE_URL
    if(!url||this.releaseChecking)return
    this.releaseChecking=true
    try{
      const headers=this.releaseEtag?{'If-None-Match':this.releaseEtag}:undefined
      const res=await request(url,{headers,signal:AbortSignal.timeout(4000)})
      if(res.status===304||!res.ok)return
      const etag=res.headers?.get?.('etag')
      if(etag)this.releaseEtag=etag
      const script=releasePattern.exec(await res.text())?.[0]
      if(!script)return
      const changed=!!this.releaseScript&&this.releaseScript!==script
      this.releaseScript=script
      if(changed&&this.peers.size)this.broadcast({type:'release',script})
    }catch{/* Site unreachable or timed out: retry on the next release tick. */}
    finally{this.releaseChecking=false}
  }
  constructor(state,env){
    this.env=env
    this.chat=env.CHAT==='on'
    this.proven=env.BADGE_KEY?badgeCheck(env.BADGE_KEY):undefined
    // Nobody may join before the names and bans are back.
    if(env.MEMORY)state.blockConcurrencyWhile(async()=>this.restore(await recall(env,state.id.toString())))
  }
  restore(memory){
    if(!memory)return
    this.memory=memory
    const {cut,guests,penalties}=memory.past
    if(cut)this.regather=Date.now()+60000
    for(const {key,name,until} of guests){
      this.names.set(key,{name,socket:undefined,until})
      // New guests continue after the highest number that is still reserved.
      this.serial=Math.max(this.serial,Number(name.split(' ')[1])||0)
    }
    for(const {act,source,until} of penalties)this.apply(act,source,until)
    if(memory.past.watch){this.watch=memory.past.watch;this.watchRevision=memory.past.revision??0}
    this.meetups.restore(memory.past.meetups)
  }
  setWatch(watch,revision){
    if(revision<this.watchRevision)return 0
    this.watch=watch
    this.watchRevision=revision
    let changed=0
    for(const q of this.peers.values())if(q.pose?.nick&&watched(this.watch,'nick',q.pose.nick)){
      delete q.pose.nick
      q.raw=JSON.stringify({...q.pose,name:q.name})
      q.fresh=q.stale=true
      changed++
    }
    return changed
  }
  apply(act,source,until){
    if(act==='mute')this.mutes.set(source,until)
    else this.reports.ban(source,until)
  }
  punish(act,source,now,until=now+banTime){
    this.apply(act,source,until)
    return this.memory?.save({op:'penalty',act,source,until})
  }
  forget(key){
    this.names.delete(key)
    void this.memory?.save({op:'forget',key})
  }
  // Strip only the incompatible parts, preserving titles, plates and earned glass.
  withFinish(score,code){
    const copy=score.slice(0,4),safe={...score[4]}
    if(code)safe.tuning=code
    else delete safe.tuning
    if(Object.keys(safe).length)copy.push(safe)
    return copy
  }
  classicScore(score){
    const code=score?.[4]?.tuning
    return code>=24?this.withFinish(score,classicFinish(code)):score
  }
  // Scores may arrive before pass verification. Hide pass-only finishes until
  // the signature checks out, then update the same score in the next batch.
  publicScore(p,now){
    const score=p.score,style=score?.[4]
    if(!style?.tuning||!needsVip(style.tuning)||p.role&&p.proven>now)return score
    return this.withFinish(score,withoutVip(style.tuning))
  }
  roster(now,finishes){
    // A new observer has no local pose history to detect a suspended tab.
    return Array.from(this.peers.values(),p=>{
      const {name,pose,sample,role}=p,current=this.publicScore(p,now)
      const score=finishes?current:this.classicScore(current)
      return {
        name,...role&&{role},...score&&{score},pose:pose?.model>=0&&staleCar(now,sample)?{...pose,ghost:true}:pose
      }
    })
  }
  fetch(request){
    const asked=request.headers.get('X-City')
    // The page's own address reaches this point as it was typed, so `?mod=` counts only from relay/mod.js.
    // `X-City` is always set by the relay.
    const modOp=asked==='mod'?new URL(request.url).searchParams.get('mod'):null
    if(modOp!==null)return Promise.resolve().then(()=>this.ownerMod(JSON.parse(modOp))).then(result=>Response.json(result),e=>Response.json({city:this.city,players:[],error:'mod: '+(e?.stack??e)}))
    if(asked==='count')return new Response(String(this.peers.size))
    if(asked==='mod')return Promise.resolve().then(()=>this.ownerMod(JSON.parse(decodeURIComponent(request.headers.get('X-Mod'))))).then(result=>Response.json(result),e=>Response.json({city:this.city,players:[],error:'mod: '+(e?.stack??e)}))
    // An address travels between cities as it is, because each city marks it
    // by itself, or cannot when its storage did not answer. It is never stored.
    const told=asked==='ban'||asked==='mute'
    const address=told?request.headers.get('X-Source'):sourceOf(request.headers.get('CF-Connecting-IP'))
    const go=source=>{
      if(!told)return this.enter(request,source,address)
      this.punish(asked,source,Date.now())
      return new Response(null,{status:204})
    }
    return this.memory?this.memory.mark(address).then(go):go(address)
  }
  enter(request,source,address){
    const now=Date.now(),url=new URL(request.url),params=url.searchParams
    // Asked without a number, as in unit tests, it is the only city there is.
    const [,number,how]=/^(\d+)(?:-(return|last))?$/.exec(request.headers.get('X-City'))??[,1,'last']
    const known=this.names.get(params.get('resume')),crowd=this.peers.size-(known?.socket?1:0)>=seats
    // Cloudflare always names the address. Only a local server does not.
    let held=0
    if(address!=='local')for(const [s,p] of this.peers)if(p.address===address&&s!==known?.socket)held++
    const crammed=held>=perSource,full=crowd||crammed
    if(url.pathname==='/'+spawnPath){
      if(full&&how!=='last')return new Response(null,{status:503})
      const poses=Array.from(this.peers.values(),p=>p.pose).filter(Boolean)
      return new Response(JSON.stringify({spot:this.pickSpawn(spawnStreets,poses,Date.now())}))
    }
    if(how==='return'&&(!known||!this.peers.size&&now>=this.regather||full)||
      full&&how!=='last'&&params.get('v')===revision&&!this.reports.banned(source,now))
      return new Response(null,{status:503})
    const [client,socket]=Object.values(new WebSocketPair())
    socket.accept()
    const response=new Response(null,{status:101,webSocket:client})
    for(const [key,entry] of this.joins)if(entry.until<=now)this.joins.delete(key)
    const entry=this.joins.get(source)??{count:0,until:now+60000}
    // Free the seat of the same player's dead connection before counting seats.
    const back=params.get('v')===revision&&!this.reports.banned(source,now)?known:undefined
    if(back?.socket)this.drop(back.socket,dropReason.replaced)
    if(params.get('v')!==revision)socket.close(4001,'version')
    else if(this.reports.banned(source,now))socket.close(4005,'banned')
    else if(this.peers.size>=seats)socket.close(4002,'full')
    else if(crammed||++entry.count>20||this.joins.size>=1000)socket.close(4003,'busy')
    else{
      this.joins.set(source,entry)
      const city=this.city=Number(number)
      const {name,key}=this.identify(back,socket,now,prefixOf(city))
      const peer={name,key,source,address,cityNumber:city,entryColo:request.headers.get('X-Entry-Colo'),since:now,voiceV2:this.chat&&params.get('voice')==='2',heardV1:params.get('heard')==='1',managed:params.get('host')==='1',leaps:[],fakes:[],reported:new Set(),stream:params.get('stream')==='1',fireworks:params.get('fireworks')==='1',rally:params.get('rally')==='1',football:params.get('football')==='1',paintball:params.get('paintball')==='1',damage:Number(params.get('damage'))||0,hits:[],last:now,seq:0,npc:0,id:0,chats:[],frames:[],moves:[],crowds:[]}
      for(const [key,until] of this.mutes)if(until<=now)this.mutes.delete(key)
      peer.quiet=this.mutes.get(source)
      peer.nonick=this.nonicks?.get(source)
      peer.finishes=params.get('finishes')==='2'
      const roster=this.roster(now,peer.finishes)
      // Only clients that opt in may send paired frames. Keep older clients at 100 ms.
      socket.send(JSON.stringify({type:'welcome',name,roster,roomId:this.roomId,chat:this.chat,voice:this.chat,...peer.voiceV2&&{voiceV2:true},rate:100,resume:key,reports:true,scores:true,meetups:true,styles:true,...this.proven&&{badges:true,moderation:true},cities:true,...city>1&&{city},...peer.managed&&{host:true},...peer.stream&&{stream:true},...peer.fireworks&&{fireworks:true,fireworksNow:now,show:this.show?.starts+showDuration>now?this.show:undefined},...peer.rally&&{rally:true,rallyNow:now,rallyState:this.rally.hello(now,name)},...peer.football&&{football:this.football.hello(now,name)},...peer.paintball&&{paintball:this.paintball.hello(now,name)},...peer.damage&&{damage:Array.from(this.damage.values(),s=>s.hit).filter(hit=>supports(peer,hit))},...this.releaseScript&&{release:this.releaseScript}}))
      this.broadcast({type:'join',name})
      this.peers.set(socket,peer)
      if(this.meetups.list.length)this.send(socket,JSON.stringify({type:'meetups',now:Date.now(),list:this.meetups.view(peer)}))
      if(!this.releaseScript)void this.checkRelease()
      // Stop the timer with the last socket so an empty room can be evicted.
      this.timer??=setInterval(()=>this.flush(),City.tick)
      socket.addEventListener('message',event=>this.receive(socket,event.data))
      socket.addEventListener('close',()=>this.drop(socket,dropReason.socket_close))
      socket.addEventListener('error',()=>this.drop(socket,dropReason.socket_error))
    }
    return response
  }
  // A returning player keeps the name but gets a fresh key, so a copied one is useless.
  identify(held,socket,now,prefix){
    for(const [key,n] of this.names)if(n===held||!n.socket&&n.until<=now)this.forget(key)
    const name=held?.name??'Гість '+(++this.serial),key=prefix+crypto.randomUUID()
    this.names.set(key,{name,socket,until:0})
    void this.memory?.save({op:'guest',key,name,until:0})
    // Insertion order is age. Only connected players survive a flood of joins.
    if(this.names.size>nameLimit)for(const [old,n] of this.names)if(!n.socket){this.forget(old);break}
    return {name,key}
  }
  drop(socket,reason,code=4004){
    const peer=this.peers.get(socket)
    if(!peer)return
    this.peers.delete(socket)
    const held=this.names.get(peer.key)
    if(held){
      held.socket=undefined
      held.until=Date.now()+nameTime
      void this.memory?.save({op:'guest',key:peer.key,name:peer.name,until:held.until})
    }
    try{socket.close(code,reason)}catch{/* Already closed by the browser. */}
    this.broadcast({type:'leave',name:peer.name})
    if(!this.peers.size){this.hostStats.flush(this.env,this.city,Date.now(),true);this.damage.clear();clearInterval(this.timer);this.timer=undefined}
  }
  send(socket,raw){
    try{socket.send(raw)}catch{this.drop(socket,dropReason.send_error)}
  }
  broadcast(event,except){
    const raw=JSON.stringify(event)
    for(const socket of [...this.peers.keys()])if(socket!==except)this.send(socket,raw)
  }
  // Poses that changed since the last tick, each serialised once and shared by every recipient.
  flush(){
    const now=Date.now(),wide=++this.ticks%farTicks===0
    if(this.ticks%40===0&&this.meetups.list.length&&this.meetups.prune(now))this.tellMeetups(now)
    if(this.ticks%scoreTicks===0)this.tally()
    if(this.ticks%rallyTicks===0)this.rally.tick(now)
    if(this.ticks%releaseTicks===0)void this.checkRelease()
    this.football.tick(now)
    this.paintball.tick(now)
    for(const [s,p] of this.peers)if(now-p.last>30000)this.drop(s,dropReason.idle_timeout)
    if(wide&&this.damage.size){
      const players=[...this.peers.values()].map(p=>p.pose).filter(Boolean)
      for(const [key,s] of this.damage)if(repairs(s.hit,now-s.start,players)){
        this.damage.delete(key)
        this.damageEvent({type:'repair',key})
      }else if(needsWork(s.hit)&&repairs(s.hit,now-s.start,players,true)){
        s.hit={...s.hit,via:undefined,work:'up'}
        this.damageEvent(s.hit)
      }
    }
    if(this.ticks%choiceTicks===0){
      this.focus()
      const all=[...this.peers.values()],lost=[]
      const changed=assignHosts(all,now,lost)
      this.hostStats.choice(all,lost,now)
      this.hostStats.flush(this.env,this.city,now)
      for(const p of changed)
        for(const [s,q] of this.peers)if(q===p){this.send(s,JSON.stringify({type:'host',name:p.host?.name}));break}
    }
    const moved=[],mid=this.ticks%midTicks===0,late=[]
    for(const p of this.peers.values()){
      if(p.fresh)moved.push(p)
      p.fresh=false
      if(mid){if(p.warm)late.push(p);p.warm=false}
    }
    if(!moved.length&&!late.length&&!wide)return
    const far=wide?[...this.peers.values()].filter(p=>p.stale):[]
    for(const p of far)p.stale=false
    for(const [socket,me] of [...this.peers]){
      const list=[]
      for(const p of moved)if(p!==me&&(!me.focus||me.focus.has(p))&&close(p.pose,me.pose,near))list.push(p.raw)
      if(me.focus)for(const p of late)if(p!==me&&!me.focus.has(p)&&close(p.pose,me.pose,near))list.push(p.raw)
      // A recipient without a pose yet has the roster from its welcome and gets the rest on the wide tick.
      for(const p of far)if(p!==me&&!close(p.pose,me.pose,near))list.push(p.raw)
      if(list.length)this.send(socket,'{"type":"poses","list":['+list.join(',')+']}')
    }
  }
  // Meetups («Збори»), see relay/meetups.js.
  tellMeetups(now=Date.now()){
    this.meetups.prune(now)
    for(const [socket,q] of [...this.peers])this.send(socket,JSON.stringify({type:'meetups',now,list:this.meetups.view(q)}))
    const packed=this.meetups.pack()
    if(packed!==this.meetups.saved){
      this.meetups.saved=packed
      void this.memory?.save({op:'meetups',list:JSON.parse(packed)})
    }
  }
  meetup(socket,p,event,now){
    const admin=p.role==='admin'&&p.proven>now
    const barred=event.type==='meetup'&&(this.reports.banned(p.source,now)||(this.mutes.get(p.source)??0)>now)
    const result=barred?{why:'muted'}:event.type==='meetup'?this.meetups.create(p,event,now)
      :event.type==='meetup-join'?this.meetups.join(p,event,now)
      :this.meetups.drop(p,event,admin)
    if(!result.ok){
      this.send(socket,JSON.stringify({type:'meetup-no',why:result.why,...result.until&&{until:result.until},now}))
      this.send(socket,JSON.stringify({type:'meetups',now,list:this.meetups.view(p)}))
      return
    }
    this.tellMeetups(now)
  }
  // One message with every changed score, so a full room costs a send per player, not per pair.
  tally(){
    const list=[]
    const now=Date.now()
    for(const p of this.peers.values()){
      const vip=!!(p.role&&p.proven>now)
      if(!p.scored&&!(p.score?.[4]?.tuning&&needsVip(p.score[4].tuning)&&p.lastVip!==vip))continue
      p.scored=false;p.lastVip=vip
      list.push([p.name,this.publicScore(p,now)])
    }
    if(!list.length)return
    if(!list.some(([,score])=>score?.[4]?.tuning>=24))return this.broadcast({type:'scores',list})
    // Encode at most twice per batch while previous releases are connected.
    const current=JSON.stringify({type:'scores',list})
    let classic
    for(const [socket,peer] of [...this.peers]){
      if(!peer.finishes)classic??=JSON.stringify({type:'scores',list:list.map(([name,score])=>[name,this.classicScore(score)])})
      this.send(socket,peer.finishes?current:classic)
    }
  }
  // Whom each player watches closely. Unset while everyone near fits.
  focus(){
    const all=[...this.peers.values()]
    for(const me of all){
      const around=all.filter(p=>p!==me&&close(p.pose,me.pose,near))
      me.focus=around.length<=focus?undefined:new Set(around
        .map(p=>[Math.hypot(p.pose.x-me.pose.x,p.pose.z-me.pose.z),p]).sort((a,b)=>a[0]-b[0]).slice(0,focus).map(([,p])=>p))
    }
  }
  receive(socket,raw){
    const p=this.peers.get(socket)
    if(!p)return
    const now=Date.now()
    p.last=now
    function allow(times,limit,period=1000){
      while(times.length&&times[0]<=now-period)times.shift()
      if(times.length>=limit)return false
      times.push(now)
      return true
    }
    // Audio has its own budget so talking cannot displace motion or ping.
    if(this.chat&&p.voice&&raw instanceof ArrayBuffer&&raw.byteLength===voiceSamples*2){
      if(!routeVoice(this,socket,p,raw,now,allow))this.drop(socket,dropReason.peer_rate)
      return
    }
    const room=this.room
    if(now-room.start>=1000){room.start=now;room.count=0}
    // Streaming supports 20 poses/s, 5 separate traffic snapshots/s, chat and ping.
    // The peer limit is an average over 10 s: a phone that lost signal delivers its backlog at once.
    // A player's stick in football or paintball has a budget of its own, and too much of it is only skipped.
    const stick=typeof raw==='string'&&(p.football&&raw.startsWith('{"type":"football-input"')||p.paintball&&raw.startsWith('{"type":"paintball-input"'))
    if(stick&&!allow(p.kicks??=[],40))return
    if(!stick&&!allow(p.frames,p.stream?320:240,10000))return this.drop(socket,dropReason.peer_rate)
    if(p.second!==room.start){p.second=room.start;p.sent=0}
    p.sent++
    // Whoever floods the city leaves it, not whoever happens to speak next.
    if(++room.count>seats*32&&p.sent>greedy)return this.drop(socket,dropReason.room_rate)
    if(this.chat&&voiceControl(this,socket,p,raw))return
    if(raw==='ping')return this.send(socket,'pong')
    // Only one pose followed by one NPC snapshot may share a frame. Decode
    // both before touching state and retain each type's size and rate limit.
    const split=p.stream&&typeof raw==='string'?raw.indexOf('\n'):-1
    const event=decode(split<0?raw:raw.slice(0,split))
    const traffic=split<0?null:decode(raw.slice(split+1))
    if(!event||split>=0&&(event.type!=='pose'||traffic?.type!=='npc'))return this.drop(socket,dropReason.invalid_frame)
    if(event.type==='pose'){
      // An average over 10 s, like the frames above. Counted by the second, the
      // backlog of a one second stall used up the next one: the newest poses
      // were thrown away and everybody saw the player stand, then leap.
      if(event.seq<=p.seq||!allow(p.moves,p.stream?230:120,10000))return
      // Others snap to a place nobody could have reached, and it lends no force to a hit.
      if(!plausible(p,event,now)){
        event.jump=true
        if(repeated(p.leaps??=[],now))return this.drop(socket,dropReason.movement)
      }
      p.canHost=event.host===true
      delete event.host
      // A jump overwritten before the tick must still make receivers snap.
      const jump=event.jump||p.fresh&&p.pose.jump
      p.seq=event.seq
      if(!this.chat||p.quiet>now||p.nonick>now||event.nick&&(blockedChat(event.nick)||watched(this.watch,'nick',event.nick)||this.env.ZP_LUNA_API_KEY&&!approvedNick(this.env,p,event.nick,now,allow)))delete event.nick
      // Bound the claimed normal impulse by recent displacement. Never use
      // the jump to a map destination as evidence of driving speed.
      if(p.pose&&!event.jump&&now-p.sample<1500){
        const speed=Math.hypot(event.x-p.pose.x,event.z-p.pose.z)*1000/Math.max(50,now-p.sample)
        p.speed=Math.max(speed,(p.speed||0)*.65)
      }else p.speed=0
      p.sample=now
      // A driver can be a network tick behind another car when leaving ghost mode.
      if(p.pose?.ghost&&event.model>=0&&!event.ghost)for(const other of this.peers.values()){
        if(other!==p&&other.pose&&overlappingCars(event,other.pose)){event.ghost=true;break}
      }
      p.pose={...event,jump}
      p.raw=JSON.stringify({...p.pose,name:p.name})
      p.fresh=p.stale=p.warm=true
      this.rally.pose(p,now)
      if(traffic)this.traffic(socket,p,traffic,allow)
    }else if(event.type==='fireworks-request'){
      if(galaWindow(now)||overlapsGala(now+countdown)||!p.fireworks||p.pose?.model!==-1||!close(p.pose,{x:launchStand[0],z:launchStand[1]},launchReach+1))return
      const shared=this.peers.size>1,gap=shared?roomCooldown:cooldown
      if(this.show&&now<this.show.starts+showDuration+gap){
        if(now<this.show.starts)this.send(socket,JSON.stringify(this.show))
        else this.send(socket,JSON.stringify({type:'fireworks-wait',until:this.show.starts+showDuration+gap}))
        return
      }
      for(const [ip,until] of this.launchers)if(until<=now)this.launchers.delete(ip)
      // Key personal cooldown by IP so reconnecting cannot bypass it; keep solo play snappy.
      const ip=p.source??p.name,until=shared?this.launchers.get(ip)??0:0
      if(until>now){
        this.send(socket,JSON.stringify({type:'fireworks-wait',until}))
        return
      }
      this.show={type:'fireworks',starts:now+countdown,name:p.name}
      this.launchers.set(ip,this.show.starts+showDuration+launcherCooldown)
      const raw=JSON.stringify(this.show)
      for(const [target,peer] of [...this.peers])if(peer.fireworks)this.send(target,raw)
    }else if(event.type==='rally-request'){
      // A few taps in a row are a person. Anything more is dropped without an answer.
      if(allow(p.calls??=[],6,10000))this.rally.request(socket,p,event,now)
    }else if(event.type==='football-input'){
      this.football.input(p,event,now)
    }else if(event.type==='football-request'){
      // Cheers must not use up the answers about a place.
      if(event.act==='cheer'?allow(p.cheers??=[],1,1400):allow(p.asks??=[],6,10000)){
        if(event.act==='join'&&this.paintball.has(p.name))this.paintball.request(socket,p,{act:'leave'},now)
        this.football.request(socket,p,event,now)
      }
    }else if(event.type==='paintball-input'){
      this.paintball.input(p,event,now)
    }else if(event.type==='paintball-request'){
      if(allow(p.asks??=[],6,10000))this.paintball.request(socket,p,event,now)
    }else if(event.type==='fireworks'){
      // The relay chooses the show time. Clients can only request one.
      return
    }else if(event.type==='strike'){
      const key=damageKey(event),old=this.damage.get(key)
      // Only the driver of a confirmed falling object can spend its one
      // follow-up. No delayed replay, extra hops or impulse amplification.
      const parent=event.via===undefined?undefined:this.damage.get(event.via)
      const invalid=event.via===undefined?
        !p.pose||p.pose.model<0||now-p.sample>1200||!close(p.pose,event,14)||event.power>Math.min(80,8+1.65*p.speed):
        !parent||parent.driver!==p.name||now-parent.start>1600||parent.spent||
        !Number.isFinite(contactDistance(parent.hit,event))||event.angle!==parent.hit.angle||
        event.power!==secondary(parent.hit,event).power
      if(!supports(p,event)||!allow(p.hits,8)||invalid||
        event.work!==undefined&&(event.work!=='folded'||!old||event.via!==undefined)||
        mode(event.kind,event.power)==='shake'||!accepts(old?.hit,event)||!old&&this.damage.size>=384){
        // Correct only the predicting driver. Replay the accepted state
        // after a race between two drivers hitting the same object.
        this.send(socket,JSON.stringify({type:'repair',key}))
        if(old)this.send(socket,JSON.stringify(old.hit))
        return
      }
      if(parent)parent.spent=true
      this.damage.set(key,{hit:event,start:event.work?old.start:now,driver:p.name})
      this.damageEvent(event)
    }else if(isMeetup(event.type)){
      this.meetup(socket,p,event,now)
    }else if(event.type==='badge'){
      void this.crown(p,event.badge)
    }else if(event.type==='score'){
      // Shown to others as the game counted it. Nothing is stored or rewarded.
      p.score=event.score
      p.scored=true
    }else if(event.type==='moderate'){
      this.moderate(socket,p,event,now,allow)
    }else if(event.type==='report'){
      const review=event.reportId&&reportMessage(this,p,event,now,recentChat)
      if(review===false)return
      const [target,q]=[...this.peers].find(([,q])=>q.name===event.name)??[]
      // One vote per target and source. A fresh connection has not seen enough to judge.
      if(!q||q===p||q.source===p.source||now-p.since<reportAge||p.reported.has(q.name)||p.reported.size>=10)return review
      p.reported.add(q.name)
      if(this.reports.add(q.source,p.source,now)){
        this.sentence('ban',q,now)
        this.drop(target,'banned',4005)
      }
      return review
    }else if(event.type==='npc'){
      this.traffic(socket,p,event,allow)
    }else if(this.chat&&event.id===p.id&&event.text===p.lastText){
      // Only the sender needs a repeated confirmation. Keep one receipt per live socket.
      const {view,...message}=event
      this.send(socket,JSON.stringify({...message,name:p.name}))
    }else if(p.quiet>now){
      this.send(socket,JSON.stringify({type:'reject',id:event.id,reason:'muted'}))
    }else if(p.pendingChat?.has(event.id)){
      if(p.pendingChat.get(event.id)!==event.text)this.send(socket,JSON.stringify({type:'reject',id:event.id}))
    }else if(!this.chat||event.id<=p.id||!allow(p.chats,3,5000)){
      this.send(socket,JSON.stringify({type:'reject',id:event.id}))
    }else if((this.env.ZP_LUNA_API_KEY?blockedMessage:blockedChat)(event.text)||sharesContact(event.text)||watched(this.watch,'text',event.text)){
      this.send(socket,JSON.stringify({type:'reject',id:event.id,reason:'moderation'}))
    }else{
      const publish=()=>{
        if(watched(this.watch,'text',event.text))return this.send(socket,JSON.stringify({type:'reject',id:event.id,reason:'moderation'}))
        p.id=event.id
        p.lastText=event.text
        ;(p.said??=[]).push(now)
        this.recent??=[]
        // Client message counters restart on reconnect. Never use them to select moderation evidence.
        const reportId=this.env.ZP_LUNA_API_KEY?crypto.randomUUID():undefined
        this.recent.push({at:now,name:p.name,nick:p.pose?.nick,text:event.text,reportId})
        if(this.recent.length>500)this.recent.shift()
        const {view,...message}=event
        this.broadcast({...message,name:p.name,reportId})
        void record(this.env,{at:now,city:this.city,room:this.roomId,name:p.name,...this.memory&&p.source&&p.source!==p.address&&{source:p.source},nick:p.pose?.nick,text:event.text,...chatLocation(view,p.pose)})
      }
      if(this.env.ZP_LUNA_API_KEY)return reviewChat(this,socket,p,event,publish)
      publish()
    }
  }
  // Everyone learns who holds a role only after the site's signature checks out.
  async crown(p,badge){
    // Counts failures in a row. A long session renews its pass many times.
    if(!this.proven||p.badges>=3)return
    p.badges=(p.badges??0)+1
    const role=await this.proven(badge)
    if(!role||![...this.peers.values()].includes(p))return
    p.badges=0
    p.proven=Number(badge.split('.')[1])
    if(p.role===role)return
    p.role=role
    this.broadcast({type:'role',name:p.name,role})
  }
  // The owner's moderation (relay/mod.js). Addresses stay inside the relay.
  ownerMod(op){
    const now=Date.now(),players=[...this.peers]
    if(op.op==='watch')return {city:this.city,changed:this.setWatch(op.watch,op.revision)}
    if(op.op==='meetups'){this.meetups.prune(now);return {city:this.city,meetups:this.meetups.summary()}}
    if(op.op==='unmeetup'){
      this.meetups.prune(now)
      let gone=[]
      if(op.id!==undefined){const m=this.meetups.remove(op.id);if(m)gone=[m]}
      else{
        const same=(a,b)=>typeof a==='string'&&a.trim().toLowerCase()===b.toLowerCase()
        const keys=new Set([...players.filter(([,p])=>same(p.name,op.name)||same(p.pose?.nick,op.name)).map(([,p])=>keyOfPeer(p)),...this.meetups.list.filter(m=>same(m.by,op.name)||same(m.nick,op.name)).map(m=>m.owner)])
        gone=this.meetups.removeOwner(keys)
      }
      if(gone.length)this.tellMeetups(now)
      return {city:this.city,removed:gone.map(m=>({id:m.id,kind:m.kind,by:m.by}))}
    }
    if(op.op==='sentence-source'){
      if(!this.memory)throw new Error('city '+this.city+' has no saved address key')
      const hit=players.filter(([,p])=>p.source===op.source)
      const saved=this.punish(op.act,op.source,now,op.until)
      for(const [s,q] of hit){
        if(op.act==='ban')this.drop(s,'banned',4005)
        else{
          q.quiet=op.until
          if(q.pose?.nick){delete q.pose.nick;q.raw=JSON.stringify({...q.pose,name:q.name});q.fresh=q.stale=true}
          this.send(s,JSON.stringify({type:'muted'}))
        }
      }
      return Promise.resolve(saved).then(()=>({city:this.city,hit:hit.map(([,p])=>p.name),changed:true}))
    }
    if(op.op==='erase'){
      // Recent messages live here only so a purge by nick finds the guest name behind it.
      const gone=m=>op.items.some(i=>i.name===m.name&&i.text===m.text)||op.names.some(n=>n.toLowerCase()===m.name.toLowerCase()||typeof m.nick==='string'&&n.toLowerCase()===m.nick.toLowerCase())
      const erased=(this.recent??[]).filter(gone)
      this.recent=(this.recent??[]).filter(m=>!gone(m))
      const names=[...new Set([...op.names,...op.names.length?erased.map(m=>m.name):[]])]
      this.broadcast({type:'chat-erase',items:op.items,...names.length&&{names}})
      return {city:this.city,erased:erased.length}
    }
    if(op.op==='online')return {city:this.city,players:players.map(([,p])=>({name:p.name,...p.pose?.nick&&{nick:p.pose.nick},
      ...p.role&&{role:p.role},...p.quiet>now&&{muted:true},chats:(p.said??[]).filter(t=>t>now-recentChat).length}))}
    const same=(a,b)=>typeof a==='string'&&a.trim().toLowerCase()===b.toLowerCase()
    if(op.op==='find')return {found:players.filter(([,p])=>same(p.name,op.name)||same(p.pose?.nick,op.name))
      .map(([,p])=>({name:p.name,...p.pose?.nick&&{nick:p.pose.nick},address:p.address??''}))}
    const hit=players.filter(([,p])=>(p.address??'')===op.address&&(op.address!==''||same(p.name,op.name)||same(p.pose?.nick,op.name)))
    const out={city:this.city,hit:hit.map(([,p])=>p.name),changed:false}
    if(op.op==='ban'||op.op==='mute'){
      // Mark the address the way this city marks it, as a forwarded sentence does.
      const mark=hit[0]?.[1].source
      const apply=source=>{
        this.punish(op.op,source,now,op.until)
        if(op.op==='mute')for(const [s,q] of hit){
          q.quiet=op.until
          if(q.pose?.nick){delete q.pose.nick;q.raw=JSON.stringify({...q.pose,name:q.name});q.fresh=q.stale=true}
          this.send(s,JSON.stringify({type:'muted'}))
        }
      }
      const dropBanned=()=>{if(op.op==='ban')for(const [s] of hit)this.drop(s,'banned',4005)}
      if(mark!==undefined)apply(mark)
      else if(op.address&&this.memory)return this.memory.mark(op.address).then(source=>{apply(source);dropBanned();return {...out,changed:true}})
      else apply(op.address||'local')
      out.changed=true
      dropBanned()
    }else if(op.op==='kick'){
      for(const [s] of hit)this.drop(s,'kicked')
    }else if(op.op==='rename'){
      // The nick goes and stays off until the given time; the guest name is the relay's own.
      for(const [,q] of hit){
        q.nonick=op.until
        if(q.pose?.nick){delete q.pose.nick;q.raw=JSON.stringify({...q.pose,name:q.name});q.fresh=q.stale=true}
      }
      if(hit.length){this.nonicks??=new Map();this.nonicks.set(hit[0][1].source,op.until)}
      out.changed=hit.length>0
    }
    return out
  }
  // An admin acts alone, unlike three reports, so the pass must still be fresh.
  // Admins cannot act on each other or on someone who shares their own network:
  // the ban goes by address and would lock the admin out too.
  moderate(socket,p,{name,act},now,allow){
    const [target,q]=[...this.peers].find(([,q])=>q.name===name)??[]
    const ok=p.role==='admin'&&p.proven>now&&!!q&&q!==p&&q.role!=='admin'&&q.source!==p.source&&allow(p.acts??=[],20,60000)
    this.send(socket,JSON.stringify({type:'moderated',name,act,ok}))
    if(!ok)return
    if(act==='mute'){
      q.quiet=now+banTime
      this.sentence('mute',q,now)
      if(q.pose?.nick){delete q.pose.nick;q.raw=JSON.stringify({...q.pose,name:q.name});q.fresh=q.stale=true}
      this.send(target,JSON.stringify({type:'muted'}))
    }else{
      this.sentence('ban',q,now)
      this.drop(target,'banned',4005)
    }
  }
  // Moving to another city must not lift a ban or a mute, so every city applies
  // and saves it, an empty one too.
  sentence(act,{source,address},now){
    this.punish(act,source,now)
    if(!this.env.CITY)return
    for(const n of numbers)if(n!==this.city)
      void cityOf(this.env,n).fetch(new Request('https://city/',{headers:{'X-City':act,'X-Source':address}})).catch(e=>console.error('City sentence',act,n,e?.message))
  }
  traffic(socket,p,event,allow){
    // Only the host's followers use these. Drop excess rather than the socket.
    if(event.seq<=p.npc||!allow(p.crowds,6))return
    p.npc=event.seq
    const now=Date.now()
    if(!nearHost(p.pose,event)){
      if(repeated(p.fakes??=[],now))this.drop(socket,dropReason.traffic)
      return
    }
    p.npcAt=now
    // A host that was just relieved may still have a snapshot on the way.
    if(p.managed&&p.host!==p)return
    const raw=JSON.stringify({...event,name:p.name})
    for(const [s,q] of [...this.peers])if(s!==socket&&(!q.managed||q.host===p)&&close(p.pose,q.pose,crowdReach)){
      if(q.managed)this.hostStats.shown(q,p.name,now)
      this.send(s,raw)
    }
  }
}

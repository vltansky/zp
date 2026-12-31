import {overlappingCars,staleCar} from '../src/driveGhost.ts'
import {cooldown,countdown,galaWindow,launchReach,launchStand,launcherCooldown,overlapsGala,roomCooldown,showDuration} from '../src/newYear/showPlan.ts'
import {accepts,needsWork,contactDistance,damageKey,mode,repairs,secondary} from '../src/streetDamage.ts'
import {decode,revision,dropReason} from '../src/cityWire.ts'
import {cityServers,onlinePath,seatServer} from '../src/cityServer.ts'
import {spawnPath,spawnStreets} from '../src/spawnStreets.ts'
import {blockedChat,sharesContact} from '../src/chatFilter.ts'
import {assignHosts} from './hosts.js'
import {banTime,focus,nearHost,plausible,repeated,reportAge,reports,sourceOf,spawnPicker} from './rules.js'
import {badgeCheck} from './badge.js'
import {changeRequests,path} from './requests.js'
import {chatHistory,chatLocation,historyPath,record} from './history.js'
import {recall} from './memory.js'
export {Requests} from './requests.js'
export {ChatHistory} from './history.js'
export {CityMemory} from './memory.js'

// Player 301 lands in the next city instead of a refusal. The header tells a
// city which one it is. It is always set here, so a client cannot choose it.
// 503 means "not in this one" and is never shown to a player.
const rooms=Array.from({length:cityServers},(_,i)=>i?'public-'+(i+1):'public')
const keyMark=city=>city>1?city+'-':''
async function admit(request,env){
  const ask=(city,mode='')=>{
    const forwarded=new Request(request)
    forwarded.headers.set('X-City',city+mode)
    return env.CITY.get(env.CITY.idFromName(rooms[city-1])).fetch(forwarded)
  }
  const {searchParams}=new URL(request.url),home=seatServer(searchParams.get('resume')??'')
  // A dropped guest of another city goes back to the people they left there.
  if(home>1&&home<=rooms.length){
    const back=await ask(home,'-return')
    if(back.status!==503)return back
  }
  // From the chosen city on, then the ones before it.
  const wanted=Number(searchParams.get('server')),from=wanted>=1&&wanted<=rooms.length?Math.floor(wanted):1
  for(let i=0;i<rooms.length-1;i++){
    const reply=await ask((from-1+i)%rooms.length+1)
    if(reply.status!==503)return reply
  }
  return ask((from-2+rooms.length)%rooms.length+1,'-last')
}
const answer=(request,body,status=200)=>new Response(body,{status,headers:{'content-type':'application/json','cache-control':'no-store',
  'access-control-allow-origin':request.headers.get('Origin'),vary:'Origin'}})
async function spawn(request,env){
  const reply=await admit(request,env)
  return answer(request,reply.body,reply.status)
}
// How many play in each city, for the start lobby. Many lobbies share one answer for a few seconds.
const countAge=5000
let counted
async function online(request,env){
  // Only the finished numbers are kept: a Worker may not wait for another request's promise.
  if(!counted||counted.env!==env||Date.now()-counted.at>countAge){
    const count=async name=>(await (await env.CITY.get(env.CITY.idFromName(name)).fetch(new Request(request))).json()).online
    const servers=await Promise.all(rooms.map(count))
    counted={env,at:Date.now(),servers}
  }
  return answer(request,JSON.stringify({servers:counted.servers,seats}))
}

export default {
  fetch(request,env){
    // Plain HTTP with CORS for the static site. The socket rule below stays exact.
    if(new URL(request.url).pathname===path)return changeRequests(request,env)
    if(new URL(request.url).pathname===historyPath)return chatHistory(request,env)
    if(!env.ORIGINS.split(',').includes(request.headers.get('Origin')))return new Response(null,{status:403})
    if(new URL(request.url).pathname==='/'+spawnPath)return spawn(request,env)
    if(new URL(request.url).pathname==='/'+onlinePath)return online(request,env)
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426})
    return admit(request,env)
  }
}

// Everyone shares one room until it is full. Each socket gets one pose batch per tick with
// only the players near it, so outbound traffic grows with local density, not
// with the square of the roster.
// It holds this many only while arrivals are spread between the spawn streets:
// three hundred in one place overload the single thread (qa/cityLoad.mjs).
const seats=300
// A 20 Hz car can cross a frame boundary and send twice within 50 ms.
// Half-period batches keep both samples without increasing the send budget.
const poseTick=25
// Near players arrive every tick. Farther ones refresh every 2 s so a player
// approaching from across the city already has a pose. Followers keep a host
// out to 220 m, so traffic snapshots reach a little farther.
const near=300,farTicks=2000/poseTick,crowdReach=260
const midTicks=200/poseTick,choiceTicks=500/poseTick,scoreTicks=10000/poseTick
// A name outlives its connection this long, so a dropped player returns as themselves.
const nameTime=600000,nameLimit=2000
const close=(a,b,reach)=>!!a&&!!b&&Math.hypot(a.x-b.x,a.z-b.z)<reach

// One in-memory roster. After a restart everyone reconnects, and CityMemory
// gives back names, mutes and bans. Damage, reports and the fireworks are lost.
const legacy=new Set(['lamp','tree','sign','bench','board','hedge','bin','fence'])
const supports=(p,hit)=>p.damage===2||p.damage===1&&legacy.has(hit.kind)
export class City {
  static get tick(){return poseTick}
  peers=new Map()
  joins=new Map()
  launchers=new Map()
  damage=new Map()
  show=undefined
  damageEvent(event){
    const raw=JSON.stringify(event)
    for(const [socket,p] of this.peers)if(event.type==='repair'?p.damage:supports(p,event))this.send(socket,raw)
  }
  // Fixed one-second window. A shifting array would cost O(n) per frame at a full room.
  room={start:0,count:0}
  // Guest numbers can be reused only after a restart. Scope client mutes to this roster.
  roomId=crypto.randomUUID()
  // Which of the two cities this is. Known from the first join.
  city=1
  serial=0
  reports=reports()
  // Sources an admin silenced. Applied when they return, not to others already here.
  mutes=new Map()
  pickSpawn=spawnPicker()
  // Resume key to guest name. The key is known only to its own browser tab.
  names=new Map()
  // Until then guests cut off by a restart may return to a city that is still empty.
  regather=0
  ticks=0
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
  }
  apply(act,source,until){
    if(act==='mute')this.mutes.set(source,until)
    else this.reports.ban(source,until)
  }
  punish(act,source,now){
    const until=now+banTime
    this.apply(act,source,until)
    void this.memory?.save({op:'penalty',act,source,until})
  }
  forget(key){
    this.names.delete(key)
    void this.memory?.save({op:'forget',key})
  }
  roster(now){
    // A new observer has no local pose history to detect a suspended tab.
    return Array.from(this.peers.values(),({name,pose,sample,role,score})=>({
      name,...role&&{role},...score&&{score},pose:pose?.model>=0&&staleCar(now,sample)?{...pose,ghost:true}:pose
    }))
  }
  fetch(request){
    const source=sourceOf(request.headers.get('CF-Connecting-IP'))
    return this.memory?this.memory.mark(source).then(mark=>this.enter(request,mark)):this.enter(request,source)
  }
  enter(request,source){
    const now=Date.now(),url=new URL(request.url),params=url.searchParams,[city,mode]=(request.headers.get('X-City')??'1').split('-')
    const known=this.names.get(params.get('resume')),full=this.peers.size-(known?.socket?1:0)>=seats
    if(url.pathname==='/'+onlinePath)return new Response(JSON.stringify({online:this.peers.size}))
    if(url.pathname==='/'+spawnPath){
      if(full&&mode!=='last')return new Response(null,{status:503})
      const poses=Array.from(this.peers.values(),p=>p.pose).filter(Boolean)
      return new Response(JSON.stringify({spot:this.pickSpawn(spawnStreets,poses,Date.now())}))
    }
    if(mode==='return'&&(!known||!this.peers.size&&now>=this.regather||full)||
      full&&mode!=='last'&&params.get('v')===revision&&!this.reports.banned(source,now))
      return new Response(null,{status:503})
    const [client,socket]=Object.values(new WebSocketPair())
    socket.accept()
    const response=new Response(null,{status:101,webSocket:client})
    for(const [key,entry] of this.joins)if(entry.until<=now)this.joins.delete(key)
    const entry=this.joins.get(source)??{count:0,until:now+60000}
    // Free the seat of the same player's dead connection before counting seats.
    const held=params.get('v')===revision&&!this.reports.banned(source,now)?known:undefined
    if(held?.socket)this.drop(held.socket,dropReason.replaced)
    if(params.get('v')!==revision)socket.close(4001,'version')
    else if(this.reports.banned(source,now))socket.close(4005,'banned')
    else if(this.peers.size>=seats)socket.close(4002,'full')
    else if(++entry.count>20||this.joins.size>=1000)socket.close(4003,'busy')
    else{
      this.joins.set(source,entry)
      this.city=Number(city)
      const {name,key}=this.identify(held,socket,now,keyMark(this.city))
      const peer={name,key,source,since:now,managed:params.get('host')==='1',leaps:[],fakes:[],reported:new Set(),stream:params.get('stream')==='1',fireworks:params.get('fireworks')==='1',damage:Number(params.get('damage'))||0,hits:[],last:now,seq:0,npc:0,id:0,chats:[],frames:[],moves:[],crowds:[]}
      for(const [key,until] of this.mutes)if(until<=now)this.mutes.delete(key)
      peer.quiet=this.mutes.get(source)
      const roster=this.roster(now)
      // Only clients that opt in may send paired frames. Keep older clients at 100 ms.
      socket.send(JSON.stringify({type:'welcome',name,roster,roomId:this.roomId,chat:this.chat,rate:100,resume:key,reports:true,scores:true,...this.proven&&{badges:true,moderation:true},...this.city>1&&{city:this.city},...peer.managed&&{host:true},...peer.stream&&{stream:true},...peer.fireworks&&{fireworks:true,fireworksNow:now,show:this.show?.starts+showDuration>now?this.show:undefined},...peer.damage&&{damage:Array.from(this.damage.values(),s=>s.hit).filter(hit=>supports(peer,hit))}}))
      this.broadcast({type:'join',name})
      this.peers.set(socket,peer)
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
    if(!this.peers.size){this.damage.clear();clearInterval(this.timer);this.timer=undefined}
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
    if(this.ticks%scoreTicks===0)this.tally()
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
      for(const p of assignHosts([...this.peers.values()],now))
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
  // One message with every changed score, so a full room costs a send per player, not per pair.
  tally(){
    const list=[]
    for(const p of this.peers.values())if(p.scored){p.scored=false;list.push([p.name,p.score])}
    if(list.length)this.broadcast({type:'scores',list})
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
    const room=this.room
    if(now-room.start>=1000){room.start=now;room.count=0}
    // Streaming supports 20 poses/s, 5 separate traffic snapshots/s, chat and ping.
    // The peer limit is an average over 10 s: a phone that lost signal delivers its backlog at once.
    if(!allow(p.frames,p.stream?320:240,10000))return this.drop(socket,dropReason.peer_rate)
    if(++room.count>seats*32)return this.drop(socket,dropReason.room_rate)
    if(raw==='ping')return this.send(socket,'pong')
    // Only one pose followed by one NPC snapshot may share a frame. Decode
    // both before touching state and retain each type's size and rate limit.
    const split=p.stream&&typeof raw==='string'?raw.indexOf('\n'):-1
    const event=decode(split<0?raw:raw.slice(0,split))
    const traffic=split<0?null:decode(raw.slice(split+1))
    if(!event||split>=0&&(event.type!=='pose'||traffic?.type!=='npc'))return this.drop(socket,dropReason.invalid_frame)
    if(event.type==='pose'){
      if(event.seq<=p.seq||!allow(p.moves,p.stream?23:12))return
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
      if(!this.chat||p.quiet>now||event.nick&&blockedChat(event.nick))delete event.nick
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
    }else if(event.type==='badge'){
      void this.crown(p,event.badge)
    }else if(event.type==='score'){
      // Shown to others as the game counted it. Nothing is stored or rewarded.
      p.score=event.score
      p.scored=true
    }else if(event.type==='moderate'){
      this.moderate(socket,p,event,now,allow)
    }else if(event.type==='report'){
      const [target,q]=[...this.peers].find(([,q])=>q.name===event.name)??[]
      // One vote per target and source. A fresh connection has not seen enough to judge.
      if(!q||q===p||q.source===p.source||now-p.since<reportAge||p.reported.has(q.name)||p.reported.size>=10)return
      p.reported.add(q.name)
      if(this.reports.add(q.source,p.source,now)){
        this.punish('ban',q.source,now)
        this.drop(target,'banned',4005)
      }
    }else if(event.type==='npc'){
      this.traffic(socket,p,event,allow)
    }else if(this.chat&&event.id===p.id&&event.text===p.lastText){
      // Only the sender needs a repeated confirmation. Keep one receipt per live socket.
      const {view,...message}=event
      this.send(socket,JSON.stringify({...message,name:p.name}))
    }else if(p.quiet>now){
      this.send(socket,JSON.stringify({type:'reject',id:event.id,reason:'muted'}))
    }else if(!this.chat||event.id<=p.id||!allow(p.chats,3,5000)){
      this.send(socket,JSON.stringify({type:'reject',id:event.id}))
    }else if(blockedChat(event.text)||sharesContact(event.text)){
      this.send(socket,JSON.stringify({type:'reject',id:event.id,reason:'moderation'}))
    }else{
      p.id=event.id
      p.lastText=event.text
      const {view,...message}=event
      this.broadcast({...message,name:p.name})
      void record(this.env,{at:now,city:this.city,room:this.roomId,name:p.name,nick:p.pose?.nick,text:event.text,...chatLocation(view,p.pose)})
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
      this.punish('mute',q.source,now)
      if(q.pose?.nick){delete q.pose.nick;q.raw=JSON.stringify({...q.pose,name:q.name});q.fresh=q.stale=true}
      this.send(target,JSON.stringify({type:'muted'}))
    }else{
      this.punish('ban',q.source,now)
      this.drop(target,'banned',4005)
    }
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
    for(const [s,q] of [...this.peers])if(s!==socket&&(!q.managed||q.host===p)&&close(p.pose,q.pose,crowdReach))this.send(s,raw)
  }
}

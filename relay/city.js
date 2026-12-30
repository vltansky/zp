import {overlappingCars,staleCar} from '../src/driveGhost.ts'
import {cooldown,countdown,launchReach,launchStand,launcherCooldown,midnightWindow,overlapsMidnight,roomCooldown,showDuration} from '../src/newYear/showPlan.ts'
import {accepts,needsWork,contactDistance,damageKey,mode,repairs,secondary} from '../src/streetDamage.ts'
import {decode,revision,dropReason} from '../src/cityWire.ts'
import {blockedChat} from '../src/chatFilter.ts'
import {changeRequests,path} from './requests.js'
export {Requests} from './requests.js'

export default {
  fetch(request,env){
    // Plain HTTP with CORS for the static site. The socket rule below stays exact.
    if(new URL(request.url).pathname===path)return changeRequests(request,env)
    if(!env.ORIGINS.split(',').includes(request.headers.get('Origin')))return new Response(null,{status:403})
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426})
    return env.CITY.get(env.CITY.idFromName('public')).fetch(request)
  }
}

// One room for the whole city. Each socket gets one pose batch per tick with
// only the players near it, so outbound traffic grows with local density, not
// with the square of the roster.
const seats=100
// A 20 Hz car can cross a frame boundary and send twice within 50 ms.
// Half-period batches keep both samples without increasing the send budget.
const poseTick=25
// Near players arrive every tick. Farther ones refresh every 2 s so a player
// approaching from across the city already has a pose. Followers keep a host
// out to 220 m, so traffic snapshots reach a little farther.
const near=300,farTicks=2000/poseTick,crowdReach=260
const close=(a,b,reach)=>!!a&&!!b&&Math.hypot(a.x-b.x,a.z-b.z)<reach

// One in-memory roster. A worker restart reconnects everyone with new identities.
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
  // Fixed one-second window. A shifting array would cost O(n) per frame at 100 seats.
  room={start:0,count:0}
  // Guest numbers can be reused only after a restart. Scope client mutes to this roster.
  roomId=crypto.randomUUID()
  serial=0
  ticks=0
  constructor(_state,env){this.chat=env.CHAT==='on'}
  roster(now){
    // A new observer has no local pose history to detect a suspended tab.
    return Array.from(this.peers.values(),({name,pose,sample})=>({
      name,pose:pose?.model>=0&&staleCar(now,sample)?{...pose,ghost:true}:pose
    }))
  }
  fetch(request){
    const [client,socket]=Object.values(new WebSocketPair())
    socket.accept()
    const response=new Response(null,{status:101,webSocket:client})
    const now=Date.now(),source=request.headers.get('CF-Connecting-IP')||'local'
    for(const [key,entry] of this.joins)if(entry.until<=now)this.joins.delete(key)
    const entry=this.joins.get(source)??{count:0,until:now+60000}
    if(new URL(request.url).searchParams.get('v')!==revision)socket.close(4001,'version')
    else if(this.peers.size>=seats)socket.close(4002,'full')
    else if(++entry.count>20||this.joins.size>=1000)socket.close(4003,'busy')
    else{
      this.joins.set(source,entry)
      const params=new URL(request.url).searchParams
      const name='Гість '+(++this.serial),peer={name,source,stream:params.get('stream')==='1',fireworks:params.get('fireworks')==='1',damage:Number(params.get('damage'))||0,hits:[],last:now,seq:0,npc:0,id:0,chats:[],frames:[],moves:[],crowds:[]}
      const roster=this.roster(now)
      // Only clients that opt in may send paired frames. Keep older clients at 100 ms.
      socket.send(JSON.stringify({type:'welcome',name,roster,roomId:this.roomId,chat:this.chat,rate:100,...peer.stream&&{stream:true},...peer.fireworks&&{fireworks:true,fireworksNow:now,show:this.show?.starts+showDuration>now?this.show:undefined},...peer.damage&&{damage:Array.from(this.damage.values(),s=>s.hit).filter(hit=>supports(peer,hit))}}))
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
  drop(socket,reason){
    const peer=this.peers.get(socket)
    if(!peer)return
    this.peers.delete(socket)
    try{socket.close(4004,reason)}catch{/* Already closed by the browser. */}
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
    const moved=[]
    for(const p of this.peers.values()){
      if(p.fresh)moved.push(p)
      p.fresh=false
    }
    if(!moved.length&&!wide)return
    const far=wide?[...this.peers.values()].filter(p=>p.stale):[]
    for(const p of far)p.stale=false
    for(const [socket,me] of [...this.peers]){
      const list=[]
      for(const p of moved)if(p!==me&&close(p.pose,me.pose,near))list.push(p.raw)
      // A recipient without a pose yet has the roster from its welcome and gets the rest on the wide tick.
      for(const p of far)if(p!==me&&!close(p.pose,me.pose,near))list.push(p.raw)
      if(list.length)this.send(socket,'{"type":"poses","list":['+list.join(',')+']}')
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
      // A jump overwritten before the tick must still make receivers snap.
      const jump=event.jump||p.fresh&&p.pose.jump
      p.seq=event.seq
      if(!this.chat||event.nick&&blockedChat(event.nick))delete event.nick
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
      p.fresh=p.stale=true
      if(traffic)this.traffic(socket,p,traffic,allow)
    }else if(event.type==='fireworks-request'){
      if(midnightWindow(now)||overlapsMidnight(now+countdown)||!p.fireworks||p.pose?.model!==-1||!close(p.pose,{x:launchStand[0],z:launchStand[1]},launchReach+1))return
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
    }else if(event.type==='npc'){
      this.traffic(socket,p,event,allow)
    }else if(this.chat&&event.id===p.id&&event.text===p.lastText){
      // Only the sender needs a repeated confirmation. Keep one receipt per live socket.
      this.send(socket,JSON.stringify({...event,name:p.name}))
    }else if(!this.chat||event.id<=p.id||!allow(p.chats,3,5000)){
      this.send(socket,JSON.stringify({type:'reject',id:event.id}))
    }else if(blockedChat(event.text)){
      this.send(socket,JSON.stringify({type:'reject',id:event.id,reason:'moderation'}))
    }else{
      p.id=event.id
      p.lastText=event.text
      this.broadcast({...event,name:p.name})
    }
  }
  traffic(socket,p,event,allow){
    // Only the host's followers use these. Drop excess rather than the socket.
    if(event.seq<=p.npc||!allow(p.crowds,6))return
    p.npc=event.seq
    const raw=JSON.stringify({...event,name:p.name})
    for(const [s,q] of [...this.peers])if(s!==socket&&close(p.pose,q.pose,crowdReach))this.send(s,raw)
  }
}

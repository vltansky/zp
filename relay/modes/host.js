import {gatherTime,holdTime,lazyTime,nextTime,overTime,soonTime,step,tickGap,watchGap} from '../../src/modes/wire.ts'

// News about the sign-up is shared this often, the score of a running match more rarely.
const newsEvery=500,scoreEvery=5000
// Messages that wait for their turn. Beyond it a slow line would play ever further in the past.
const backlog=3

// One mode in one city: the queue and the match itself. What the game is comes from
// its ServerMode (src/modes/server.ts). It lives in memory, so a relay restart ends
// it, and the next welcome tells the pages. People are kept by guest name, which
// outlives a dropped connection.
export class ModeHost{
  // Signed up and not on the pitch, in the order they came.
  queue=[]
  phase='idle'
  starts=0
  round=0
  // Place in the match to {name,inputs,...}.
  on=new Map()
  match=undefined
  changed=false
  shownTaken=undefined
  told=0
  scored=0
  constructor(city,mode,taken=()=>undefined){this.city=city;this.mode=mode;this.taken=taken}
  // The whole city shares one timer and one process. A mistake here costs the match, never the city.
  guard(run){
    try{return run()}catch(e){
      console.error('Mode',this.mode.id,e?.stack??e)
      this.match=undefined;this.on.clear();this.queue=[];this.phase='idle';this.changed=true
    }
  }
  peers(){return [...this.city.peers].filter(([,p])=>p.modes?.has(this.mode.id))}
  online(name){return this.peers().some(([,p])=>p.name===name)}
  seatOf(name){for(const [i,s] of this.on)if(s.name===name)return i}
  get free(){return this.match&&this.phase==='playing'&&this.mode.open(this.match)?this.mode.seats-this.on.size:0}
  view(name,now=Date.now(),extra){
    const at=this.queue.indexOf(name),seat=this.seatOf(name),{mode,match}=this,taken=this.phase==='idle'?this.taken():undefined
    return {type:mode.id,now,phase:this.phase,starts:this.starts,round:this.round,waiting:this.queue.length,
      people:[...this.on].map(([i,s])=>[i,s.name]),free:this.free,...at>=0&&{queue:at},...seat!==undefined&&{seat},
      ...match&&{score:mode.score(match),left:mode.left(match)},...taken&&{taken},...extra}
  }
  // For the welcome. The player is not among the peers of the city yet.
  hello(now,name){
    // A new connection counts its messages from one, even when the old one was still open.
    const s=this.on.get(this.seatOf(name))
    if(s)Object.assign(s,{answered:0,used:0,left:0,inputs:[],now:this.mode.quiet})
    return this.view(name,now)
  }
  show(now){
    this.changed=false
    this.told=now
    this.shownTaken=this.taken()
    for(const [socket,p] of this.peers())this.city.send(socket,JSON.stringify(this.view(p.name,now)))
  }
  request(socket,p,event,now){this.guard(()=>this.answer(socket,p,event,now))}
  answer(socket,p,{act},now){
    if(!p.modes?.has(this.mode.id))return
    const {name}=p,seat=this.seatOf(name),queued=this.queue.includes(name)
    if(act==='cheer'){
      if(this.phase==='playing'&&seat===undefined&&this.watches(p))for(const s of [this.forPlayers,this.forWatchers])s.cheers++
      return
    }
    if(act==='join'&&seat===undefined&&!queued&&!(this.phase==='idle'&&this.taken())){
      this.queue.push(name)
      if(this.phase==='idle')this.gather(now,gatherTime)
      this.fill(now)
    }else if(act==='leave'){
      this.queue=this.queue.filter(n=>n!==name)
      if(seat!==undefined)this.off(seat,now)
      if(this.phase==='gathering'&&!this.queue.length)this.phase='idle'
    }
    this.hurry(now)
    // The answer is immediate, the others may hear a moment later.
    this.changed=true
    if(this.city.peers.has(socket))this.city.send(socket,JSON.stringify(this.view(name,now)))
  }
  gather(now,wait){
    this.phase='gathering'
    this.round=now
    this.starts=now+wait
  }
  // Nobody else can come: everybody who could has signed up, or all places are taken.
  hurry(now){
    if(this.phase==='gathering'&&(this.queue.length>=this.mode.seats||this.peers().every(([,p])=>this.queue.includes(p.name))))
      this.starts=Math.min(this.starts,now+soonTime)
  }
  kickOff(now){
    this.queue=this.queue.filter(n=>this.online(n))
    if(!this.queue.length){this.phase='idle';this.changed=true;return}
    this.match=this.mode.create(Math.random()*2**31|0)
    this.phase='playing'
    this.clock=now
    this.spare=0
    this.scored=now
    this.forPlayers={at:0,news:[],cheers:0}
    this.forWatchers={at:0,news:[],cheers:0}
    this.fill(now)
    this.show(now)
  }
  // The queue takes the places that bots hold.
  fill(now){
    while(this.free>0&&this.queue.length){
      const at=this.queue.findIndex(n=>this.online(n))
      if(at<0)return
      const [name]=this.queue.splice(at,1),i=this.mode.placeFor(new Set(this.on.keys()),this.match)
      this.on.set(i,{name,inputs:[],answered:0,used:0,now:this.mode.quiet,left:0})
      this.mode.seat(this.match,i,true,true)
      this.changed=true
    }
  }
  off(i,now,lost){
    const s=this.on.get(i)
    this.on.delete(i)
    if(this.match)this.mode.seat(this.match,i,false)
    this.changed=true
    if(lost)for(const [socket,p] of this.peers())if(p.name===s.name)this.city.send(socket,JSON.stringify(this.view(p.name,now,{lost})))
    this.fill(now)
  }
  input(p,{i}){
    const s=this.on.get(this.seatOf(p.name))
    if(!s||this.phase!=='playing')return
    const last=s.inputs.at(-1)
    if(i[0]<=(last?.seq??s.answered))return
    s.inputs.push({seq:i[0],steps:i[1],...this.mode.read(i)})
    while(s.inputs.length>backlog){
      // A press in the message that is skipped still counts.
      const old=s.inputs.shift()
      this.mode.merge(s.inputs[0],old)
    }
  }
  // What a person asks for in the next step. Without news the stick stays where it was.
  take(s){
    if(!s.left){
      const next=s.inputs.shift()
      if(!next)return this.mode.held(s.now)
      s.now=next;s.left=next.steps;s.answered=next.seq;s.used=0
    }
    const first=!s.used
    s.left--;s.used++
    return first?s.now:this.mode.held(s.now)
  }
  watches(p){const {centre:[x,z],reach}=this.mode;return !!p.pose&&Math.hypot(p.pose.x-x,p.pose.z-z)<reach}
  tick(now){this.guard(()=>this.step(now))}
  step(now){
    if(this.phase==='gathering'&&now>=this.starts)this.kickOff(now)
    else if(this.phase==='over'&&now>=this.starts){
      this.match=undefined
      this.on.clear()
      this.queue=this.queue.filter(n=>this.online(n))
      if(this.queue.length){this.gather(now,nextTime);this.hurry(now)}else this.phase='idle'
      this.changed=true
    }else if(this.phase==='playing')this.run(now)
    // Another mode came to the venue, or left it.
    if(this.taken()!==this.shownTaken)this.changed=true
    if(this.changed&&now-this.told>=newsEvery)this.show(now)
  }
  run(now){
    const m=this.match,{mode}=this
    // A paused or overloaded relay does not try to catch up.
    this.spare=Math.min(.2,this.spare+(now-this.clock)/1000)
    this.clock=now
    while(this.spare>=step&&!mode.over(m)){
      this.spare-=step
      const inputs=[]
      for(const [i,s] of this.on)inputs[i]=this.take(s)
      mode.advance(m,inputs)
    }
    const news=mode.news(m),names=new Map(this.peers().map(([socket,p])=>[p.name,socket]))
    for(const [i,s] of [...this.on]){
      const person=names.has(s.name)
      if(person){if(s.gone){s.gone=undefined;mode.seat(m,i,true)}}
      else if(!s.gone){s.gone=now;s.now=mode.quiet;s.inputs=[];mode.seat(m,i,false)}
      if(s.gone&&now-s.gone>holdTime)this.off(i,now)
      else if(mode.idle(m,i)>lazyTime)this.off(i,now,'idle')
    }
    const full=mode.over(m)
    if(full){
      this.phase='over'
      this.starts=now+overTime
      this.changed=true
    }else if(!this.on.size){
      // Nobody is left to play for. Those who wait begin anew.
      this.match=undefined
      this.phase='idle'
      if(this.queue.length)this.gather(now,soonTime)
      this.changed=true
      return
    }
    const due=(s,gap)=>{s.news.push(...news);if(!full&&now-s.at<gap)return;s.at=now;return true}
    const players=due(this.forPlayers,tickGap),watchers=due(this.forWatchers,watchGap)
    if(!players&&!watchers)return
    const body=mode.tick(m,this.round)
    const pack=s=>{
      const raw=JSON.stringify({...body,...s.news.length&&{h:s.news},...s.cheers&&{r:s.cheers}})
      s.news=[];s.cheers=0
      return raw
    }
    if(players){
      const shared=pack(this.forPlayers).slice(0,-1)
      for(const [i,s] of this.on){
        const socket=names.get(s.name)
        if(socket)this.city.send(socket,shared+','+JSON.stringify(mode.own(m,i,s.answered,s.used)).slice(1))
      }
    }
    if(watchers){
      const raw=pack(this.forWatchers)
      for(const [socket,p] of this.peers())if(this.seatOf(p.name)===undefined&&this.watches(p))this.city.send(socket,raw)
    }
    if(now-this.scored>=scoreEvery){this.scored=now;this.changed=true}
  }
}

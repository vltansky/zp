import {bot} from '../src/paintball/bots.ts'
import {Match,step} from '../src/paintball/rules.ts'
import {fieldCentre} from '../src/paintball/field.ts'
import {fired,gatherTime,happened,holdTime,lateTime,lazyTime,nextTime,overTime,ownOf,placeFor,readInput,seats,soonTime,
  tickGap,tickOf,walkOut,watchGap,watchReach} from '../src/paintball/wire.ts'

// News about the sign-up is shared this often, the score of a running match more rarely.
const newsEvery=500,scoreEvery=5000
// Messages that wait for their turn. Beyond it a slow line would play ever further in the past.
const backlog=3
const quiet={u:0,v:0,yaw:0,pitch:0,fire:false,refill:false}

// «Прапорець», the paintball of one city: the queue and the match itself. It lives in memory, so a
// relay restart ends it, and the next welcome tells the pages. People are kept by
// guest name, which outlives a dropped connection.
export class Paintball{
  // Signed up and not on the field, in the order they came.
  queue=[]
  phase='idle'
  starts=0
  round=0
  // Place in the match to {name,inputs,...}.
  on=new Map()
  match=undefined
  changed=false
  told=0
  scored=0
  constructor(city){this.city=city}
  // The whole city shares one timer and one process. A mistake here costs the match, never the city.
  guard(run){
    try{return run()}catch(e){
      console.error('Paintball',e?.stack??e)
      this.match=undefined;this.on.clear();this.queue=[];this.phase='idle';this.changed=true
    }
  }
  peers(){return [...this.city.peers].filter(([,p])=>p.paintball)}
  has(name){return this.queue.includes(name)||this.seatOf(name)!==undefined}
  online(name){return this.peers().some(([,p])=>p.name===name)}
  seatOf(name){for(const [i,s] of this.on)if(s.name===name)return i}
  get free(){return this.match&&this.phase==='playing'&&this.match.left>lateTime?seats-this.on.size:0}
  view(name,now=Date.now(),extra){
    const at=this.queue.indexOf(name),seat=this.seatOf(name)
    return {type:'paintball',now,phase:this.phase,starts:this.starts,round:this.round,waiting:this.queue.length,
      people:[...this.on].map(([i,s])=>[i,s.name]),free:this.free,...at>=0&&{queue:at},...seat!==undefined&&{seat},
      ...this.match&&{score:[...this.match.score],left:Math.ceil(this.match.left)},...extra}
  }
  // For the welcome. The player is not among the peers of the city yet.
  hello(now,name){
    // A new connection counts its messages from one, even when the old one was still open.
    const s=this.on.get(this.seatOf(name))
    if(s)Object.assign(s,{answered:0,used:0,left:0,inputs:[],now:quiet})
    return this.view(name,now)
  }
  show(now){
    this.changed=false
    this.told=now
    for(const [socket,p] of this.peers())this.city.send(socket,JSON.stringify(this.view(p.name,now)))
  }
  request(socket,p,event,now){this.guard(()=>this.answer(socket,p,event,now))}
  answer(socket,p,{act},now){
    if(!p.paintball)return
    const {name}=p,seat=this.seatOf(name),queued=this.queue.includes(name)
    // One game at a time: a footballer stays a footballer.
    if(act==='join'&&(seat===undefined||this.phase==='over')&&!queued&&!this.city.football.has(name)){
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
    if(this.phase==='gathering'&&(this.queue.length>=seats||this.peers().every(([,p])=>this.queue.includes(p.name))))
      this.starts=Math.min(this.starts,now+soonTime)
  }
  kickOff(now){
    this.queue=this.queue.filter(n=>this.online(n))
    if(!this.queue.length){this.phase='idle';this.changed=true;return}
    this.match=new Match({seed:Math.random()*2**31|0,bots:bot})
    this.match.wait=walkOut*60
    this.phase='playing'
    this.clock=now
    this.spare=0
    this.scored=now
    this.forPlayers={at:0,news:[],shots:[]}
    this.forWatchers={at:0,news:[],shots:[]}
    this.fill(now)
    this.show(now)
  }
  // The queue takes the places that bots hold.
  fill(now){
    while(this.free>0&&this.queue.length){
      const at=this.queue.findIndex(n=>this.online(n))
      if(at<0)return
      const [name]=this.queue.splice(at,1),i=placeFor(new Set(this.on.keys()),this.match.score)
      this.on.set(i,{name,inputs:[],answered:0,used:0,now:quiet,left:0,seen:now})
      this.match.seat(i,true)
      // Nothing of the one before.
      this.match.men[i].tally={hits:0,painted:0,flags:0,shots:0}
      this.changed=true
    }
  }
  off(i,now,lost){
    const s=this.on.get(i)
    this.on.delete(i)
    this.match?.seat(i,false)
    this.changed=true
    if(lost)for(const [socket,p] of this.peers())if(p.name===s.name)this.city.send(socket,JSON.stringify(this.view(p.name,now,{lost})))
    this.fill(now)
  }
  input(p,{i},now){
    const s=this.on.get(this.seatOf(p.name))
    if(!s||this.phase!=='playing')return
    const last=s.inputs.at(-1)
    if(i[0]<=(last?.seq??s.answered))return
    s.seen=now
    s.inputs.push({seq:i[0],steps:i[1],seen:i[7],...readInput(i)})
    while(s.inputs.length>backlog){
      // A refill in the message that is skipped still counts.
      const old=s.inputs.shift()
      s.inputs[0].refill||=old.refill
    }
  }
  // What a person asks for in the next step. Without news he goes on, but does not fire.
  take(s,m){
    if(!s.left){
      const next=s.inputs.shift()
      if(!next)return {...s.now,fire:false,refill:false}
      s.now=next;s.left=next.steps;s.answered=next.seq;s.used=0
      // How old the picture is that he aims at. The match forgives only a little of it.
      m.lag=next.seen?this.match.tick-next.seen:0
    }
    s.left--;s.used++
    return s.now
  }
  watches(p){return !!p.pose&&Math.hypot(p.pose.x-fieldCentre[0],p.pose.z-fieldCentre[1])<watchReach}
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
    if(this.changed&&now-this.told>=newsEvery)this.show(now)
  }
  run(now){
    const m=this.match
    // A paused or overloaded relay does not try to catch up.
    this.spare=Math.min(.2,this.spare+(now-this.clock)/1000)
    this.clock=now
    while(this.spare>=step&&m.phase!=='full'){
      this.spare-=step
      const inputs=[]
      for(const [i,s] of this.on)inputs[i]=this.take(s,m.men[i])
      m.advance(inputs)
    }
    const news=happened(m.happenings.splice(0)),balls=fired(m.shots.splice(0)),names=new Map(this.peers().map(([socket,p])=>[p.name,socket]))
    for(const [i,s] of [...this.on]){
      const person=names.has(s.name)
      if(person){if(s.gone){s.gone=undefined;m.seat(i,true)}}
      else if(!s.gone){s.gone=now;s.now=quiet;s.inputs=[];m.seat(i,false)}
      if(s.gone&&now-s.gone>holdTime)this.off(i,now)
      else if(m.men[i].idle>lazyTime*60)this.off(i,now,'idle')
    }
    if(m.phase==='full'){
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
    const full=m.phase==='full',due=(s,gap)=>{s.news.push(...news);s.shots.push(...balls);if(!full&&now-s.at<gap)return;s.at=now;return true}
    const players=due(this.forPlayers,tickGap),watchers=due(this.forWatchers,watchGap)
    if(!players&&!watchers)return
    const body=tickOf(m,this.round)
    const pack=s=>{
      const raw=JSON.stringify({...body,...s.news.length&&{h:s.news},...s.shots.length&&{b:s.shots}})
      s.news=[];s.shots=[]
      return raw
    }
    if(players){
      const shared=pack(this.forPlayers).slice(0,-1)
      for(const [i,s] of this.on){
        const socket=names.get(s.name)
        if(socket)this.city.send(socket,shared+','+JSON.stringify(ownOf(m.men[i],s.answered,s.used,m.men[i].person&&m.men[i].idle<600)).slice(1))
      }
    }
    if(watchers){
      const raw=pack(this.forWatchers)
      for(const [socket,p] of this.peers())if(this.seatOf(p.name)===undefined&&this.watches(p))this.city.send(socket,raw)
    }
    if(now-this.scored>=scoreEvery){this.scored=now;this.changed=true}
  }
}

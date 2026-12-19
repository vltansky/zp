import {decode,revision} from '../src/cityWire.ts'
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

// One in-memory roster. A worker restart reconnects everyone with new identities.
export class City {
  peers=new Map()
  joins=new Map()
  room=[]
  // Guest numbers can be reused only after a restart. Scope client mutes to this roster.
  roomId=crypto.randomUUID()
  serial=0
  constructor(_state,env){this.chat=env.CHAT==='on'}
  fetch(request){
    const [client,socket]=Object.values(new WebSocketPair())
    socket.accept()
    const response=new Response(null,{status:101,webSocket:client})
    const now=Date.now(),source=request.headers.get('CF-Connecting-IP')||'local'
    for(const [key,entry] of this.joins)if(entry.until<=now)this.joins.delete(key)
    const entry=this.joins.get(source)??{count:0,until:now+60000}
    if(new URL(request.url).searchParams.get('v')!==revision)socket.close(4001,'version')
    else if(this.peers.size>=12)socket.close(4002,'full')
    else if(++entry.count>20||this.joins.size>=1000)socket.close(4003,'busy')
    else{
      this.joins.set(source,entry)
      const name='Гість '+(++this.serial),peer={name,last:now,seq:0,npc:0,id:0,chats:[],frames:[],moves:[],crowds:[]}
      const roster=Array.from(this.peers.values(),p=>({name:p.name,pose:p.pose}))
      // rate is the pose interval in ms. Older clients ignore it and keep 210 ms.
      socket.send(JSON.stringify({type:'welcome',name,roster,roomId:this.roomId,chat:this.chat,rate:100}))
      this.broadcast({type:'join',name})
      this.peers.set(socket,peer)
      // Stop the timer with the last socket so an empty room can be evicted.
      this.timer??=setInterval(()=>{
        for(const [s,p] of this.peers)if(Date.now()-p.last>30000)this.drop(s)
      },5000)
      socket.addEventListener('message',event=>this.receive(socket,event.data))
      socket.addEventListener('close',()=>this.drop(socket))
      socket.addEventListener('error',()=>this.drop(socket))
    }
    return response
  }
  drop(socket){
    const peer=this.peers.get(socket)
    if(!peer)return
    this.peers.delete(socket)
    try{socket.close(4004,'left')}catch{/* Already closed by the browser. */}
    this.broadcast({type:'leave',name:peer.name})
    if(!this.peers.size){clearInterval(this.timer);this.timer=undefined}
  }
  broadcast(event,except){
    const raw=JSON.stringify(event)
    for(const socket of this.peers.keys())if(socket!==except){
      try{socket.send(raw)}catch{this.drop(socket)}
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
    // Frames cover 10 poses/s, 5 traffic snapshots/s, chat and ping. The room budget scales with the 12-seat cap.
    if(!allow(p.frames,24)||!allow(this.room,288))return this.drop(socket)
    if(raw==='ping')return socket.send('pong')
    const event=decode(raw)
    if(!event)return this.drop(socket)
    if(event.type==='pose'){
      if(event.seq<=p.seq||!allow(p.moves,12))return
      p.seq=event.seq
      p.pose=event
      this.broadcast({...event,name:p.name},socket)
    }else if(event.type==='npc'){
      // Only the host's followers use these. Drop excess rather than the socket.
      if(event.seq<=p.npc||!allow(p.crowds,6))return
      p.npc=event.seq
      this.broadcast({...event,name:p.name},socket)
    }else if(this.chat&&event.id===p.id&&event.text===p.lastText){
      // Only the sender needs a repeated confirmation. Keep one receipt per live socket.
      socket.send(JSON.stringify({...event,name:p.name}))
    }else if(!this.chat||event.id<=p.id||!allow(p.chats,3,5000)){
      socket.send(JSON.stringify({type:'reject',id:event.id}))
    }else{
      p.id=event.id
      p.lastText=event.text
      this.broadcast({...event,name:p.name})
    }
  }
}

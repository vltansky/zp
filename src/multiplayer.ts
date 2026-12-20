import {invitePanel,invited} from './cityInvite.ts'
import {cityPeer} from './cityPeer.ts'
import {cityTabs,tabRoute} from './cityTabs.ts'
import {telemetry} from './telemetry.ts'
import type {Controls} from './control.ts'
import {cityChat} from './cityChat.ts'
import {cityActors} from './cityActors.ts'
import {closeReason,configuredCity,endpoint,revision,type Npc,type Pose} from './cityWire.ts'
import type {npcSync} from './npcSync.ts'
import {hud,roster,type Link} from './cityHud.ts'
import {sharedSpawn,spawnSlot,spawnSlots} from './spawnSlots.ts'
import {cafeSeats} from './cafeSeats.ts'
import {clink} from './clink.ts'
import {sound} from './radio.ts'

type Peer={name:string,pose?:Pose}
type Event=
  |{type:'welcome',name:string,roomId?:string,roster:Peer[],chat:boolean,rate?:number}
  |{type:'chat',name:string,text:string,id:number}
  |{type:'join'|'leave',name:string}
  |{type:'reject',id:number}
  |Pose&{name:string}
  // The public relay batches nearby poses once per tick.
  |{type:'poses',list:(Pose&{name:string})[]}
  |Npc&{name:string}

export function multiplayer(ui:Controls,crowd:ReturnType<typeof npcSync>,...args:Parameters<typeof cityActors>){
  const page=new URL(location.href)
  const host=configuredCity(page,document.querySelector<HTMLMetaElement>('meta[name="zp-relay"]')?.content??'')
  // The invitation fragment has already been removed. Never announce an invited guest to the public city.
  const address=invited?undefined:endpoint(page,host)
  if(!invited&&!address&&(!tabRoute(page,host)||typeof BroadcastChannel==='undefined'))return
  let tabs:ReturnType<typeof cityTabs>|undefined
  let friend=false
  const actors=cityActors(...args)
  const seats=ui.player.world?cafeSeats(ui.player.world):[]
  actors.seating(seats)
  // Names of other players seated at the local table.
  ui.company=()=>{
    const me=ui.player.seat
    if(!me)return []
    return [...bodies].filter(([,b])=>b.seat!==undefined&&seats[b.seat]?.table===me.table).map(([name])=>name)
  }
  const peers=new Map<string,number>()
  let roomId:string|undefined
  let timedOut=false
  let socket:WebSocket|undefined,self='',retry=0,attempt=0,ack=0,request=0,waiting=0
  let previous='',seq=0,jump=true,last=0,lastSeen=0,solo=false,chatOn=false,link:Link='solo',still=0
  // A relay without `rate` still caps poses at 5/s. Tabs and private peers have no cap.
  const legacy=210,fast=100
  let interval=legacy
  try{solo=localStorage.getItem('zp-solo')==='1'}catch{/* Storage may be unavailable. */}
  // Public players share one opening spawn. A later guest still parked there
  // takes the next free bay. Solo play and QA keep the surveyed spawn.
  const p0=ui.player
  let origin=sharedSpawn(page,address)&&p0.drive?
    {x:p0.x,z:p0.z,yaw:p0.yaw}:undefined
  let parked=origin
  const bodies=new Map<string,Pose>()
  const serial=(name:string)=>Number(/^Гість (\d+)$/.exec(name)?.[1]??NaN)
  // Guest numbers order relay players. Tabs and private peers have no number
  // but distinct names, which both sides sort the same way.
  const before=(a:string,b:string)=>{
    const x=serial(a),y=serial(b)
    return Number.isNaN(x)||Number.isNaN(y)?a<b:x<y
  }
  // Last snapshot time per broadcasting player, on the performance clock.
  const hosts=new Map<string,number>()
  let hosting=false,npcSeq=0,lastNpc=0
  // The earliest nearby player who is already broadcasting leads. Anyone with
  // a later player nearby and no leader broadcasts. A bus ride keeps its own
  // simulation because the trip follows a local vehicle.
  function role(now:number){
    const p=ui.player
    const reach=(name:string,keep:boolean)=>{
      const b=bodies.get(name)
      return !!b&&Math.hypot(b.x-p.x,b.z-p.z)<(keep?220:150)
    }
    let leader:string|undefined
    if(ui.traffic&&!p.trip)for(const [name,at] of hosts)
      if(now-at<1500&&before(name,self)&&reach(name,name===crowd.host)&&(!leader||before(name,leader)))leader=name
    crowd.follow(leader)
    hosting=!leader&&ui.traffic&&[...bodies.keys()].some(name=>before(self,name)&&reach(name,hosting))
  }
  function settled(){
    const p=ui.player
    if(origin&&parked&&(!p.drive||p.speed||p.side||p.yaw!==origin.yaw||Math.hypot(p.x-parked.x,p.z-parked.z)>.01))origin=undefined
    return !origin
  }
  function settle(){
    if(settled()||!origin||!self)return
    const mine=serial(self),p=ui.player
    // Only earlier guests hold a bay, so two simultaneous arrivals never both yield.
    const others=[...bodies].filter(([name])=>serial(name)<mine).map(([,body])=>body)
    const slot=spawnSlot(spawnSlots(p,origin),others)
    if(slot.x===parked!.x&&slot.z===parked!.z)return
    p.x=slot.x;p.z=slot.z;p.y=p.world.ground(slot.x,slot.z,p.y,true)
    parked=slot
    jump=true
  }
  function show(next:Link=link){
    link=next
    const view=hud(link,peers.size,self)
    chat.status(view,link==='online'?chatOn:view.online)
  }
  function send(text:string,retryDraft:boolean){
    if(tabs){
      if(!tabs.chat(++request,text))return chat.finish(friend?'Немає зв’язку':'Немає інших вкладок')
      // BroadcastChannel does not echo to the sending tab or acknowledge delivery.
      chat.finish()
      chat.append(self,text,true)
      return
    }
    if(!socket||socket.readyState!==WebSocket.OPEN)return chat.finish('Немає зв’язку')
    // Timeout leaves the ID live for a late echo or an explicit retry on this socket.
    // Disconnect invalidates it because the relay assigns a new guest on reconnect.
    if(!retryDraft||!waiting)waiting=++request
    try{socket.send(JSON.stringify({type:'chat',text,id:waiting}))}
    catch{
      waiting=0
      return chat.finish('Немає зв’язку')
    }
    ack=window.setTimeout(()=>chat.finish('Доставку не підтверджено',true),5000)
  }
  function toggle(){
    // Ending a private ride does not opt this browser out of the public city.
    if(friend)return stop('solo')
    solo=!!tabs||!!socket||!!retry
    try{localStorage.setItem('zp-solo',solo?'1':'0')}catch{/* Keep this choice for the current tab. */}
    if(solo){
      stop('solo')
      if(address)ui.toast('Ви граєте соло. «У місто» повертає до спільного міста.')
    }else connect()
  }
  const chat=cityChat(ui,send,toggle)
  function stop(next:Link,reconnecting=false){
    clearTimeout(retry)
    clearTimeout(ack)
    retry=waiting=0
    const old=socket
    // Invalidate callbacks before closing. A late close must not clear a new roster.
    socket=undefined
    old?.close()
    tabs?.close()
    friend=false
    tabs=undefined
    self=previous=''
    jump=true
    actors.clear()
    peers.clear()
    bodies.clear()
    hosts.clear()
    hosting=false
    crowd.follow(undefined)
    crowd.guests([])
    // Keep outage timing through automatic retries only. Solo, pagehide,
    // invitations and terminal refusals end the current public session.
    if(!reconnecting){
      telemetry?.connection.reset()
      chat.resetHistory()
    }
    show(next)
  }
  function receive(event:Event){
    if(event.type==='welcome'){
      // Keep history across transport loss only if guest numbers still identify the same people.
      if(!event.chat||!event.roomId||event.roomId!==roomId)chat.resetHistory()
      roomId=event.roomId
      self=event.name
      attempt=0
      roster(peers,event,self)
      for(const peer of event.roster)if(peer.pose){
        actors.receive(peer.name,peer.pose)
        bodies.set(peer.name,peer.pose)
      }
      chatOn=event.chat
      interval=typeof event.rate==='number'&&event.rate>=fast&&event.rate<=1000?event.rate:legacy
      show('online')
      settle()
    }else if(event.type==='join'){
      roster(peers,event,self)
      if(socket)show()
    }else if(event.type==='leave'){
      roster(peers,event,self)
      bodies.delete(event.name)
      hosts.delete(event.name)
      crowd.forget(event.name)
      chat.clearLine(event.name)
      actors.leave(event.name)
      if(socket)show()
    }else if(event.type==='poses'){
      for(const pose of event.list)receive(pose)
    }else if(event.type==='pose'){
      // A toast from a player seated at the local table.
      const me=ui.player.seat,before=bodies.get(event.name)?.cheer,them=event.seat===undefined?undefined:seats[event.seat]
      if(me&&them&&event.cheer!==undefined&&before!==undefined&&event.cheer!==before&&me.table===them.table){
        ui.toast(event.name+': Будьмо!')
        clink(ui.audio,sound.muted)
      }
      actors.receive(event.name,event)
      bodies.set(event.name,event)
      if(origin)settle()
    }else if(event.type==='npc'){
      const now=performance.now()
      hosts.set(event.name,now)
      crowd.receive(event.name,event,now)
    }
    else if(event.type==='chat'||event.type==='reject'){
      if(event.id===waiting&&(event.type==='reject'||event.name===self)){
        clearTimeout(ack)
        waiting=0
        chat.finish(event.type==='reject'?'Зачекайте й повторіть':'')
      }
      if(event.type==='chat'&&event.id>(peers.get(event.name)??Infinity)){
        peers.set(event.name,event.id)
        chat.append(event.name,event.text,event.name===self)
      }
    }
  }
  function connect(){
    stop('connecting',true)
    if(!address){
      try{
        tabs=cityTabs(event=>{
          const before=peers.size
          if(event.type==='pose'&&!peers.has(event.name))peers.set(event.name,0)
          receive(event)
          if(before!==peers.size)show('tabs')
        })
        self=tabs.name
        interval=fast
        peers.set(self,0)
        show('tabs')
      }catch{stop('noTabs')}
      return
    }
    const url=new URL(address)
    url.searchParams.set('v',revision)
    const ws=socket=new WebSocket(url)
    timedOut=false
    lastSeen=Date.now()
    ws.onmessage=e=>{
      if(socket!==ws)return
      lastSeen=Date.now()
      if(e.data==='pong')return
      const event:Event=JSON.parse(e.data)
      if(event.type==='welcome')telemetry?.connection.welcome(performance.now())
      receive(event)
    }
    ws.onclose=e=>{
      if(socket!==ws)return
      telemetry?.connection.close(e.code,timedOut?'client_timeout':closeReason(e.code,e.reason),performance.now())
      telemetry?.fault('multiplayer',e.code)
      if(e.code===4001)return stop('outdated')
      if(e.code===4002||e.code===4003)return stop('full')
      stop('reconnecting',true)
      retry=window.setTimeout(connect,Math.min(30000,1000*2**attempt++))
    }
  }
  // Clock runs independently of rendering, including when the menu covers the city.
  setInterval(()=>{
    if(!socket)return
    if(Date.now()-lastSeen>30000){timedOut=true;socket.close()}
    else if(socket.readyState===WebSocket.OPEN)socket.send('ping')
  },10000)
  window.addEventListener('pagehide',()=>stop('solo'))
  const menu=document.querySelector<HTMLDialogElement>('#cityMenu')
  window.addEventListener('pageshow',e=>{if(e.persisted&&!solo&&!friend&&!invited&&!menu?.open)connect()})
  // The title must not claim a public seat. Private invitations also close
  // the menu on entry, after their peer has taken ownership of the session.
  if(solo||invited){
    stop('solo')
    if(solo&&address)ui.toast('Збережено режим соло. «У місто» повертає до спільного міста.')
  }else if(address&&menu?.open)menu.addEventListener('close',()=>{
    if(!friend&&!solo&&!socket)connect()
  },{once:true})
  else connect()
  invitePanel((code,joining,share,play,failed)=>
    cityPeer(code,joining,share,peer=>{
      // A private room replaces the local tab channel. Never forward its messages into other tabs.
      stop('connecting')
      tabs=peer
      friend=true
      solo=false
      self=peer.name
      interval=fast
      peers.set(joining?'Водій':'Гість',0)
      show('friend')
      play()
      ui.toast('Друг у місті. Рушайте, щоб побачити одне одного.')
    },receive,connected=>{
      if(!connected)return failed()
      stop('friendLeft')
      ui.toast('З’єднання з другом завершено')
    }))
  return {
    group:actors.group,
    jump(){
      jump=true
      origin=undefined
    },
    frame(dt:number,now:number,visible:boolean){
      if(!self)return
      settled()
      const p=ui.player
      if(chat.writing&&p.drive)p.speed*=Math.exp(-dt*8)
      if(now-last>=interval&&(tabs||socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<8192)){
        const chair=p.seat?seats.indexOf(p.seat):-1,d=ui.drink
        const state={x:p.x,y:p.y,z:p.z,yaw:Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw)),model:p.drive?p.model:-1,
          ...(chair>=0?{seat:chair,sip:(d?.sips??0)%1000,cheer:(d?.cheers??0)%1000}:{})}
        const key=JSON.stringify(state)
        // Resend a stationary pose occasionally in case the last sample was rate limited.
        // One repeat after stopping lets receivers zero their extrapolated velocity.
        still=key===previous?still+1:0
        if(jump||still<2||now-last>5000){
          const pose:Pose={type:'pose',...state,seq:++seq,jump}
          if(tabs)tabs.pose(pose)
          else socket?.send(JSON.stringify(pose))
          jump=false
          previous=key
          last=now
        }
      }
      role(now)
      crowd.guests([...bodies.values()].map(b=>({x:b.x,y:b.y,z:b.z,yaw:b.yaw,drive:b.model>=0})))
      if(hosting&&now-lastNpc>=200){
        lastNpc=now
        const npc=crowd.snapshot(++npcSeq)
        if(tabs)tabs.npc(npc)
        else if(socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<8192)socket.send(JSON.stringify(npc))
      }
      actors.frame(dt,chat.lines,self,visible?newPosition(p):undefined)
    }
  }
}

function newPosition(p:Controls['player']){
  return {x:p.x,y:p.y,z:p.z,model:p.drive?p.model:-1}
}

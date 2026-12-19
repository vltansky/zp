import {invitePanel,invited} from './cityInvite.ts'
import {cityPeer} from './cityPeer.ts'
import {cityTabs,tabRoute} from './cityTabs.ts'
import {telemetry} from './telemetry.ts'
import type {Controls} from './control.ts'
import {cityChat} from './cityChat.ts'
import {cityActors} from './cityActors.ts'
import {configuredCity,endpoint,revision,type Pose} from './cityWire.ts'

type Peer={name:string,pose?:Pose}
type Event=
  |{type:'welcome',name:string,roomId?:string,roster:Peer[],chat:boolean}
  |{type:'chat',name:string,text:string,id:number}
  |{type:'join'|'leave',name:string}
  |{type:'reject',id:number}
  |Pose&{name:string}

export function multiplayer(ui:Controls,...args:Parameters<typeof cityActors>){
  const page=new URL(location.href)
  const host=configuredCity(page,document.querySelector<HTMLMetaElement>('meta[name="zp-relay"]')?.content??'')
  // The invitation fragment has already been removed. Never announce an invited guest to the public city.
  const address=invited?undefined:endpoint(page,host)
  if(!invited&&!address&&(!tabRoute(page,host)||typeof BroadcastChannel==='undefined'))return
  let tabs:ReturnType<typeof cityTabs>|undefined
  let friend=false
  const actors=cityActors(...args)
  const peers=new Map<string,number>()
  let roomId:string|undefined
  let socket:WebSocket|undefined,self='',retry=0,attempt=0,ack=0,request=0,waiting=0
  let previous='',seq=0,jump=true,last=0,lastSeen=0,solo=false
  try{solo=localStorage.getItem('zp-solo')==='1'}catch{/* Storage may be unavailable. */}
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
    solo=!!tabs||!!socket||!!retry
    try{localStorage.setItem('zp-solo',solo?'1':'0')}catch{/* Keep this choice for the current tab. */}
    if(solo)stop('Соло · До міста')
    else connect()
  }
  const chat=cityChat(ui,send,toggle)
  function stop(label:string,reconnecting=false){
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
    if(!reconnecting)chat.resetHistory()
    chat.status(label)
  }
  function receive(event:Event){
    if(event.type==='welcome'){
      // Keep history across transport loss only if guest numbers still identify the same people.
      if(!event.chat||!event.roomId||event.roomId!==roomId)chat.resetHistory()
      roomId=event.roomId
      self=event.name
      attempt=0
      peers.set(self,0)
      for(const peer of event.roster){
        peers.set(peer.name,0)
        if(peer.pose)actors.receive(peer.name,peer.pose)
      }
      chat.status('Місто · '+self+' · Соло',event.chat)
    }else if(event.type==='join')peers.set(event.name,0)
    else if(event.type==='leave'){
      peers.delete(event.name)
      chat.clearLine(event.name)
      actors.leave(event.name)
    }else if(event.type==='pose')actors.receive(event.name,event)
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
    stop('З’єднання · Соло',true)
    if(!address){
      try{
        tabs=cityTabs(event=>{
          const before=peers.size
          if(event.type==='pose'&&!peers.has(event.name))peers.set(event.name,0)
          receive(event)
          if(before!==peers.size)chat.status(self+' · Соло',peers.size>0)
        })
        self=tabs.name
        chat.status(self+' · Соло')
      }catch{stop('Вкладки недоступні · Повторити')}
      return
    }
    const url=new URL(address)
    url.searchParams.set('v',revision)
    const ws=socket=new WebSocket(url)
    lastSeen=Date.now()
    ws.onmessage=e=>{
      if(socket!==ws)return
      lastSeen=Date.now()
      if(e.data==='pong')return
      receive(JSON.parse(e.data))
    }
    ws.onclose=e=>{
      if(socket!==ws)return
      telemetry?.fault('multiplayer',e.code)
      if(e.code===4001)return stop('Оновіть гру')
      if(e.code===4002||e.code===4003)return stop('Місто зайняте · Повторити')
      stop('Відновлення · Соло',true)
      retry=window.setTimeout(connect,Math.min(30000,1000*2**attempt++))
    }
  }
  // Clock runs independently of rendering, including when the menu covers the city.
  setInterval(()=>{
    if(!socket)return
    if(Date.now()-lastSeen>30000)socket.close()
    else if(socket.readyState===WebSocket.OPEN)socket.send('ping')
  },10000)
  window.addEventListener('pagehide',()=>stop('Соло · До міста'))
  const menu=document.querySelector<HTMLDialogElement>('#cityMenu')
  window.addEventListener('pageshow',e=>{if(e.persisted&&!solo&&!friend&&!invited&&!menu?.open)connect()})
  // The title must not claim a public seat. Private invitations also close
  // the menu on entry, after their peer has taken ownership of the session.
  if(solo||invited)stop('Соло · До міста')
  else if(address&&menu?.open)menu.addEventListener('close',()=>{
    if(!friend&&!solo&&!socket)connect()
  },{once:true})
  else connect()
  invitePanel((code,joining,share,play,failed)=>
    cityPeer(code,joining,share,peer=>{
      // A private room replaces the local tab channel. Never forward its messages into other tabs.
      stop('З’єднання')
      tabs=peer
      friend=true
      solo=false
      self=peer.name
      peers.set(joining?'Водій':'Гість',0)
      chat.status('Вдвох · Соло',true)
      play()
      ui.toast('Друг у місті. Рушайте, щоб побачити одне одного.')
    },receive,connected=>{
      if(!connected)return failed()
      stop('Друг вийшов · До міста')
      ui.toast('З’єднання з другом завершено')
    }))
  return {
    group:actors.group,
    jump(){jump=true},
    frame(dt:number,now:number,visible:boolean){
      if(!self)return
      const p=ui.player
      if(chat.writing&&p.drive)p.speed*=Math.exp(-dt*8)
      if(now-last>=210&&(tabs||socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<8192)){
        const state={x:p.x,y:p.y,z:p.z,yaw:Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw)),model:p.drive?p.model:-1}
        const key=JSON.stringify(state)
        // Resend a stationary pose occasionally in case the last sample was rate limited.
        if(jump||key!==previous||now-last>5000){
          const pose:Pose={type:'pose',...state,seq:++seq,jump}
          if(tabs)tabs.pose(pose)
          else socket?.send(JSON.stringify(pose))
          jump=false
          previous=key
          last=now
        }
      }
      actors.frame(dt,chat.lines,self,visible?newPosition(p):undefined)
    }
  }
}

function newPosition(p:Controls['player']){
  return {x:p.x,y:p.y,z:p.z,model:p.drive?p.model:-1}
}

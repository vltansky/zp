import type {MeetupRequest} from './meetupWire.ts'
import type {Fireworks} from './newYear/showPlan.ts'
import type {Strike} from './streetDamage.ts'
import {decode,revision,type Npc,type Pose} from './cityWire.ts'

export function tabRoute(url:URL,host:string){
  return !host&&!url.hash&&/^https?:$/.test(url.protocol)&&/^\/zp(?:\/(?:index\.html)?)?$/.test(url.pathname)&&
    !['qa','reference','benchmark','multiplayer'].some(key=>url.searchParams.has(key))
}

type TabEvent={type:'leave',name:string}|(Exclude<NonNullable<ReturnType<typeof decode>>,{type:'fireworks-request'|'rally-request'|'football-request'|'football-input'|'paintball-request'|'paintball-input'|'report'|'badge'|'moderate'|'score'|MeetupRequest['type']}>&{name:string})
export function cityTabs(receive:(event:TabEvent)=>void,snapshot?:()=>Strike[]){
  // A new channel and identity belong to one page lifetime, never shared storage.
  const bytes=crypto.getRandomValues(new Uint32Array(1))
  const name='Вкладка '+bytes[0].toString(16).padStart(8,'0')
  const channel=new BroadcastChannel('zp-tabs-damage2-'+revision)
  const seen=new Map<string,number>()
  let latest:Pose|undefined
  const post=(data:string)=>channel.postMessage({name,data})
  function leave(peer:string){
    if(seen.delete(peer))receive({type:'leave',name:peer})
  }
  channel.onmessage=({data:packet})=>{
    const peer=packet?.name,raw=packet?.data
    if(typeof peer!=='string'||!/^Вкладка [0-9a-f]{8}$/.test(peer)||peer===name||typeof raw!=='string')return
    if(raw==='bye')return leave(peer)
    // Background tabs may have stopped rendering. Answer a late join from the last sample.
    if(raw==='hello'){
      if(latest){
        post(JSON.stringify(latest))
        for(const hit of snapshot?.()??[])post(JSON.stringify(hit))
      }
      return
    }
    const event=decode(raw)
    if(event?.type==='chat')delete event.view
    // Only a validated position admits a peer. Match the relay's 12-player limit.
    if(!event||event.type==='fireworks-request'||event.type==='rally-request'||event.type==='football-request'||event.type==='football-input'||event.type==='paintball-request'||event.type==='paintball-input'||event.type==='report'||event.type==='badge'||event.type==='moderate'||event.type==='score'||event.type==='meetup'||event.type==='meetup-join'||event.type==='meetup-drop'||!seen.has(peer)&&(event.type!=='pose'||seen.size>=11))return
    seen.set(peer,Date.now())
    receive({...event,name:peer})
  }
  // Hidden tabs can run timers only once a minute. Allow two missed beats
  // before dropping a crashed tab, then rediscover on return from suspension.
  const timer=setInterval(()=>{
    for(const [peer,time] of seen)if(Date.now()-time>150000)leave(peer)
    if(latest)post(JSON.stringify(latest))
  },15000)
  function discover(){
    post('hello')
    if(latest)post(JSON.stringify(latest))
  }
  document.addEventListener('visibilitychange',discover)
  discover()
  return {name,
    pose(p:Pose){latest=p;post(JSON.stringify(p))},
    fireworks(show:Fireworks){post(JSON.stringify(show))},
    strike(hit:Strike){post(JSON.stringify(hit))},
    npc(n:Npc){post(JSON.stringify(n))},
    chat(id:number,text:string){
      if(!seen.size)return false
      post(JSON.stringify({type:'chat',id,text}))
      return true
    },
    close(){
      clearInterval(timer)
      document.removeEventListener('visibilitychange',discover)
      post('bye')
      channel.close()
    }}
}

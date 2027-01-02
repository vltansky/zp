// One real player physics drive or a walk, sent through the real relay room
// and shown by the real cityActors, while the network stalls. Returns how
// visibly the shown player leaves the way a body can move.
import * as T from 'three'
import {City} from '../relay/city.js'
import {revision} from '../src/cityWire.ts'
import {cityActors} from '../src/cityActors.ts'
import {measureGo} from '../src/peerDrive.ts'
import {driver,trueAt} from './peerDrive.mjs'

class Socket{
  ears=new Map();hear=()=>{}
  accept(){}
  send(raw){if(raw!=='pong')this.hear(raw)}
  close(){this.closed=true}
  addEventListener(type,run){this.ears.set(type,run)}
}
function dial(room,ip){
  const real=globalThis.Response
  let socket
  Object.assign(globalThis,{WebSocketPair:class{0=new Socket();1=socket=new Socket()},Response:class{}})
  try{room.fetch({url:`https://relay/?stream=1&host=1&v=${revision}`,headers:{get:name=>name==='X-City'?null:ip}})}
  finally{globalThis.Response=real;Reflect.deleteProperty(globalThis,'WebSocketPair')}
  clearInterval(room.timer)
  return socket
}
// Runs 40 m out and back again with turns no car could make.
export function runner(seconds=16,hz=60,speed=6){
  const list=[]
  let x=0,z=0
  for(let i=0;i<=seconds*hz;i++){
    const t=i/hz,yaw=Math.floor(t/4)%2*Math.PI/2
    list.push({t:t*1000,x,y:0,z,yaw,speed})
    x+=Math.sin(yaw)*speed/hz;z-=Math.cos(yaw)*speed/hz
  }
  return list
}
export {driver}

const element=()=>({append(){},remove(){},style:{},lastChild:{textContent:''},firstElementChild:{textContent:''},classList:{toggle(){}},toggleAttribute(){},setAttribute(){},removeAttribute(){},dataset:{}})
// Runs with a page's elements and a clock of its own.
export function stage(run){
  const saved=globalThis.document,clock=performance.now,date=Date.now,now={ms:1_000_000}
  Object.assign(globalThis,{document:{createElement:element,createTextNode:()=>({}),getElementById:element}})
  performance.now=()=>now.ms;Date.now=()=>now.ms
  try{return run(now)}
  finally{performance.now=clock;Date.now=date;Object.assign(globalThis,{document:saved})}
}
// Every stall is [from s, length s]: nothing gets through, then all of it at once.
export function replay(samples,{car=true,up=[],down=[],delay=35,hz=60,cadence=50}){
  const out={snaps:0,jump:0,rush:0,error:0,rebuilt:0,worst:0}
  stage(clock=>{
    const base=clock.ms,set=ms=>{now=ms;clock.ms=base+ms}
    let now=0
    const room=new City(null,{CHAT:'on'}),me=dial(room,'10.0.0.1'),peer=dial(room,'10.0.0.2')
    const pipe=(stalls)=>{
      let last=0
      return at=>{
        let due=at+delay
        for(const [from,long] of stalls)if(due>=from*1000&&due<(from+long)*1000)due=(from+long)*1000
        return last=Math.max(last,due)
      }
    }
    const rise=pipe(up),fall=pipe(down),sent=[],mail=[]
    me.hear=raw=>mail.push({at:fall(now),raw})
    const body=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()),cam=new T.PerspectiveCamera()
    const clips=['Idle','Walk','Run'].map(name=>new T.AnimationClip(name,1,[]))
    const source=new T.Group()
    source.add(new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()))
    const actors=cityActors(new T.Scene(),cam,Array(12).fill(body),source,clips,()=>false)
    // The watcher keeps up with the player, or the relay would thin the poses out.
    let steps=0
    const follow=s=>me.ears.get('message')({data:JSON.stringify({type:'pose',x:s.x,y:0,z:s.z,yaw:0,model:-1,seq:++steps,jump:true})})
    let next=0,seq=0,shown,body0,errors=0,count=0,tick=0
    const end=samples.at(-1).t
    for(let f=1;f*1000/hz<end;f++){
      const t=f*1000/hz,i=Math.min(samples.length-1,f),s=samples[i]
      while(tick+25<=t){
        tick+=25;set(tick)
        while(sent.length&&sent[0].at<=now)peer.ears.get('message')({data:sent.shift().raw})
        room.flush()
      }
      set(t)
      if(f%30===1)follow(s)
      if(t>=next){
        next+=cadence
        const go=car?measureGo(samples[i-1],s,1/hz):undefined
        sent.push({at:rise(t),raw:JSON.stringify({type:'pose',x:s.x,y:0,z:s.z,yaw:Math.atan2(Math.sin(s.yaw),Math.cos(s.yaw)),model:car?3:-1,...go&&{go,lag:delay},seq:++seq,jump:seq===1,sent:Math.round(t)})})
      }
      while(mail.length&&mail[0].at<=now){
        const e=JSON.parse(mail.shift().raw)
        if(e.type==='poses')for(const p of e.list)actors.receive(p.name,p)
      }
      const real=trueAt(samples,t)
      // Near enough to be drawn, too far for the shadow that needs a canvas.
      cam.position.set(real.x,100,real.z)
      actors.frame(1/hz,performance.now(),delay,new Map(),'me',new Map(),new T.Vector3(),2,false)
      const drawn=actors.group.children[0]
      if(!drawn)continue
      if(body0&&drawn!==body0)out.rebuilt++
      body0=drawn
      const at={x:drawn.position.x,z:drawn.position.z}
      if(shown&&t>1500){
        const step=Math.hypot(at.x-shown.x,at.z-shown.z),fast=step*hz,own=Math.abs(real.speed)
        out.jump=Math.max(out.jump,step-own/hz)
        // A metre in one frame on top of its own way is seen as a leap.
        if(step-own/hz>1)out.snaps++
        out.rush=Math.max(out.rush,fast-own)
        const e=Math.hypot(at.x-real.x,at.z-real.z)
        errors+=e;count++;out.worst=Math.max(out.worst,e)
      }
      shown=at
    }
    out.error=errors/count
  })
  return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,Math.round(v*100)/100]))
}

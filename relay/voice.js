import {voiceDistance,voiceRange} from '../src/voiceWire.ts'

const fresh=(p,now)=>p.pose&&now-p.sample<7500
const audible=(p,q,now)=>p!==q&&fresh(p,now)&&!q.blockedVoice?.has(p.name)&&voiceDistance(p.pose,q.pose)<voiceRange

// Rank only active sources. Don't let a distant arrival interrupt a nearby
// sentence, or reorder the four channels every time two cars cross.
function selected(room,p,q,now){
  const previous=q.channels
  if(!previous||now>=q.nextRank){
    const scores=[]
    for(const other of room.peers.values()){
      if(!other.voice||!(now-other.spoke<350)||other.quiet>now||!audible(other,q,now))continue
      scores.push([other.name,voiceDistance(other.pose,q.pose)-(previous?.has(other.name)?2:0)])
    }
    scores.sort((a,b)=>a[1]-b[1])
    q.channels=new Set(scores.slice(0,4).map(pair=>pair[0]))
    q.nextRank=now+200
  }
  if(q.channels.size<4)q.channels.add(p.name)
  return q.channels.has(p.name)
}

export function voiceControl(room,socket,p,raw){
  if(raw==='voice:on'||raw==='voice:off'){
    p.voice=raw==='voice:on'
    p.watch=false
    p.channels=undefined
    if(!p.voice)p.spoke=undefined
    else if(p.voiceV2)room.send(socket,'{"type":"voice-ready"}')
    return true
  }
  if(!p.voiceV2||typeof raw!=='string'||!raw.startsWith('voice:'))return false
  if(raw==='voice:watch'){p.watch=!p.voice;return true}
  if(raw==='voice:quiet'){p.spoke=undefined;return true}
  const match=/^voice:(mute|unmute):(\d{1,9})$/.exec(raw)
  if(!match)return false
  const name='Гість '+match[2]
  if(match[1]==='mute'){
    p.blockedVoice??=new Set()
    if(p.blockedVoice.size<200)p.blockedVoice.add(name)
  }else p.blockedVoice?.delete(name)
  p.channels=undefined
  return true
}

export function routeVoice(room,socket,p,raw,now,allow){
  if(!allow(p.audio??=[],220,10000))return false
  if(!allow(p.speech??=[],22)||p.quiet>now||!fresh(p,now))return true
  // The client sends five tail packets after a peak. A single noisy tap
  // shouldn't advertise a conversation to everyone in the street.
  if(!(now-p.spoke<180)){p.started=now;p.framesSpoken=0}
  p.spoke=now
  const sustained=++p.framesSpoken>=8&&now-p.started>=400
  let packet
  for(const [target,q] of room.peers){
    if(!(q.voice||q.watch&&sustained)||!fresh(q,now)||!audible(p,q,now))continue
    if(!q.voice){
      if(!(q.nextCue>now)){
        q.nextCue=now+10000
        q.watch=false
        room.send(target,'{"type":"voice-near"}')
      }
      continue
    }
    if(!selected(room,p,q,now)||!allow(q.heard??=[],100))continue
    if(!packet){
      packet=new ArrayBuffer(raw.byteLength+4)
      new DataView(packet).setUint32(0,Number(p.name.slice('Гість '.length)))
      new Uint8Array(packet,4).set(new Uint8Array(raw))
    }
    room.send(target,packet)
  }
  if(packet&&p.voiceV2&&!p.forwarded){
    p.forwarded=true
    room.send(socket,'{"type":"voice-forwarded"}')
  }
  return true
}

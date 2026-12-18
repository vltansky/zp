import {cadence,scuff,stepSurface} from './stepSound.ts'
import type {Player} from './motion.ts'
import {basinKind,poolJets} from './boulevard.ts'
import {key,size,type World} from './geography.ts'
import type {Motorist} from './traffic.ts'

type Listener={x:number;z:number;yaw:number}
type Source={type:string;p:readonly [number,number]}
type Channel={gain:number;pan:number}
type Vehicle=Pick<Motorist,'x'|'z'|'speed'|'service'>

// Limit each layer to its strongest nearby source. A queue of buses or
// a whole avenue of fountains must not sum to an uncontrolled level.
export function ambientMix(listener:Listener,items:readonly Source[],cars:readonly Vehicle[],hour:number,rain:boolean){
  const water={gain:0,pan:0},road={gain:0,pan:0},birds={gain:0,pan:0},leaves={gain:0,pan:0}
  const voices={gain:0,pan:0},dog={gain:0,pan:0},transit={gain:0,pan:0}
  const c=Math.cos(listener.yaw),s=Math.sin(listener.yaw)
  function hear(channel:Channel,x:number,z:number,radius:number,amount=1){
    const dx=x-listener.x,dz=z-listener.z,d=Math.hypot(dx,dz)
    const gain=(1-d/radius)*amount
    if(gain<=channel.gain)return
    channel.gain=gain
    channel.pan=.81*(dx*c+dz*s)/Math.max(2,d)
  }
  let atStop=false
  for(const {type,p:[x,z]} of items){
    if(type==='fountain')hear(water,x,z,29)
    if(type==='tree'){
      hear(leaves,x,z,16)
      if(hour>5&&hour<20&&!rain)hear(birds,x,z,22)
    }
    if(!rain&&hour>=7&&hour<21){
      if(type==='bench'||type==='bus_stop')hear(voices,x,z,13)
      if(type==='yard')hear(dog,x,z,38)
    }
    if(type==='bus_stop'&&Math.hypot(x-listener.x,z-listener.z)<9)atStop=true
  }
  for(const car of cars){
    const moving=Math.min(1,Math.abs(car.speed)/11)
    hear(road,car.x,car.z,atStop?39:31,moving)
    if(car.service)hear(transit,car.x,car.z,26,.48+.52*moving)
  }
  return {water,road,birds,leaves,voices,dog,transit}
}

// Keep the sound field independent of camera direction and page eviction.
// Only reindex the adjoining blocks when the player crosses a block edge.
export function soundSources(world:World,trees:readonly number[][]){
  // Water polygons can span multiple terrain pages. Index their outlets
  // once, independent of which side the listener approaches from.
  const outlets:Source[]=[]
  for(const area of world.city.areas){
    const kind=basinKind(area)
    if(!kind||kind==='hearts')continue
    const jets=poolJets(area)
    if(!jets.length)jets.push([(area.p[0][0]+area.p[2][0])/2,(area.p[0][1]+area.p[2][1])/2])
    for(const p of jets)outlets.push({type:'fountain',p})
  }
  let last=NaN,points:Source[]=[]
  return ({x,z}:Listener)=>{
    const i=Math.floor(x/size),j=Math.floor(z/size)
    if(last===key(i,j))return points
    last=key(i,j)
    points=outlets.filter(({p:[u,v]})=>Math.abs(u/size-i-.5)<1.5&&Math.abs(v/size-j-.5)<1.5)
    for(const [u,v] of trees)if(Math.abs(u/size-i-.5)<1.5&&Math.abs(v/size-j-.5)<1.5)
      points.push({type:'tree',p:[u,v]})
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      const cell=world.cells.get(key(a,b))
      if(!cell)continue
      for(const item of cell.items)if(item.type==='fountain'||item.type==='tree'||item.type==='bench'||item.type==='bus_stop')points.push(item)
      for(const house of cell.buildings)if(house.type==='house'||house.type==='detached')
        points.push({type:'yard',p:house.p[0]})
      for(const item of cell.details)if(item.kind==='bus_stop')points.push({type:item.kind,p:item.p[0]})
      for(const row of cell.treeRows??[])for(const [u,v] of row.stems)points.push({type:'tree',p:[u,v]})
    }
    return points
  }
}

export function citySound(world:World,trees:readonly number[][]){
  const sources=soundSources(world,trees)
  // The engine suspends its own context. A separate opt-in context lets the
  // player switch either checkbox off without suspending the other layer.
  const audio=new AudioContext()
  const master=audio.createGain()
  master.gain.value=0
  master.connect(audio.destination)
  // Underground, mute the street separately so stair impacts still reach
  // the master. All scheduled sounds must follow the same pause/mute gate.
  const street=audio.createGain()
  street.connect(master)
  const buffer=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate)
  const noise=buffer.getChannelData(0)
  for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1
  function layer(frequency:number,level:number,rate:number){
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter()
    const gain=audio.createGain(),pan=audio.createStereoPanner()
    source.buffer=buffer;source.loop=true;source.playbackRate.value=rate
    filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=.68
    gain.gain.value=0
    source.connect(filter).connect(gain).connect(pan).connect(street)
    source.start()
    return (channel:Channel,t:number)=>{
      gain.gain.setTargetAtTime(level*channel.gain,t,.18)
      pan.pan.setTargetAtTime(channel.pan,t,.13)
    }
  }
  const water=layer(1420,.058,1),leaves=layer(590,.037,.73),road=layer(175,.146,.91)
  const transit=layer(95,.19,.53)
  const step=cadence()
  let nextCall=0,nextDog=0,nextVoices=0,playing=false
  function burst(out:AudioNode,t:number,hz:number,peak:number,duration:number,q=1){
    const sound=audio.createBufferSource(),filter=audio.createBiquadFilter(),amp=audio.createGain()
    sound.buffer=buffer
    filter.type='bandpass'
    filter.frequency.setValueAtTime(hz,t)
    filter.frequency.exponentialRampToValueAtTime(hz*.63,t+duration)
    filter.Q.value=q
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(peak,t+.009)
    amp.gain.exponentialRampToValueAtTime(.00001,t+duration)
    sound.connect(filter).connect(amp).connect(out)
    sound.start(t,Math.random()*3)
    sound.stop(t+duration)
  }
  function distant(t:number,{gain,pan}:Channel,dog:boolean){
    const branch=audio.createStereoPanner()
    branch.pan.value=pan
    branch.connect(street)
    // Short falling resonances suggest a bark or indistinct syllables.
    // Leave gaps so a whole row of sources never becomes a continuous loop.
    for(let i=0;i<(dog?2:6);i++){
      const start=t+i*(dog?.29:.16)+Math.random()*.05
      const pitch=(dog?540:290)*(1+Math.random()*.42)
      burst(branch,start,pitch,gain*(dog?.21:.09),dog?.24:.31,7)
      burst(branch,start,pitch*(dog?1.8:3.2),gain*(dog?.085:.027),.19,4)
    }
  }
  function chirp(t:number,{gain,pan}:Channel){
    const branch=audio.createStereoPanner()
    branch.pan.value=pan
    branch.connect(street)
    const pitch=2510+620*Math.random()
    for(const i of [0,1]){
      const tone=audio.createOscillator(),envelope=audio.createGain()
      const start=t+i*.174,f=pitch*(1+.2*i)
      tone.frequency.setValueAtTime(f,start)
      tone.frequency.exponentialRampToValueAtTime(f*1.29,start+.035)
      tone.frequency.exponentialRampToValueAtTime(f*.87,start+.102)
      envelope.gain.setValueAtTime(0,start)
      envelope.gain.linearRampToValueAtTime(gain*.01,start+.022)
      envelope.gain.exponentialRampToValueAtTime(.00001,start+.114)
      tone.connect(envelope).connect(branch)
      tone.start(start);tone.stop(start+.12)
    }
  }
  const silent=()=>{
    master.gain.setTargetAtTime(0,audio.currentTime,.015)
    step(0,0)
    playing=false
  }
  // Frame callbacks stop in a background tab. Silence the output from
  // visibilitychange itself and release its listener with the context.
  const controller=new AbortController()
  document.addEventListener('visibilitychange',silent,{signal:controller.signal})
  return {
    audio,
    close(){controller.abort();void audio.close()},
    walk(p:Player,metres:number,dt:number){
      if(!playing||document.hidden||p.trip||p.drive||p.vertical!==0||!metres){step(0,0);return}
      const stairs=p.passage?.run(p.x,p.z)
      if(!step(metres,dt,stairs?.f.tread))return
      const kind=stairs?'stair':p.passage?'stone':stepSurface(world,p.x,p.z)
      const [frequency,gain,length]=scuff[kind]
      const t=audio.currentTime,strength=metres>dt*2.65?1.32:1
      burst(master,t,158,gain*strength*1.65,.124)
      burst(master,t+.022,frequency*(.9+Math.random()*.2),gain*strength,length,kind==='metal'?6:1)
      if(kind==='gravel')burst(master,t+.053,2460,.039,.17)
    },
    frame(p:Player,cars:Vehicle[],hour:number,rain:boolean,enabled:boolean){
      if(!enabled||document.hidden){if(playing)silent();return}
      const t=audio.currentTime
      street.gain.setTargetAtTime(p.belowStreet?0:1,t,.09)
      if(!playing){
        playing=true
        master.gain.setTargetAtTime(1,t,.14)
        nextCall=t+1+Math.random()*3
        nextVoices=t+1;nextDog=t+4
      }
      if(p.belowStreet)return
      const mix=ambientMix(p,sources(p),cars,hour,rain)
      transit(mix.transit,t)
      if(t>nextDog&&mix.dog.gain>.24){
        distant(t,mix.dog,true)
        nextDog=t+26+Math.random()*28
      }
      if(t>nextVoices&&mix.voices.gain>.16){
        distant(t,mix.voices,false)
        nextVoices=t+4+Math.random()*7
      }
      water(mix.water,t);road(mix.road,t);leaves(mix.leaves,t)
      if(mix.birds.gain>.2&&t>nextCall){
        chirp(t,mix.birds)
        nextCall=t+9+Math.random()*18
      }
    }
  }
}

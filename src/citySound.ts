import {birdHabitat,sparrowCalls} from './localBirds.ts'
import {cadence,scuff,stepSurface} from './stepSound.ts'
import type {Player} from './motion.ts'
import type {World} from './geography.ts'
import {seatStride,seats,soundField} from './soundField.ts'
import {ambientMix,birdCall,birdInterval,brakeHiss,distantCall,footfall,horn,recordedBird,seatPool,soundSources,
  soundVoices,surroundings,type Vehicle} from './soundScene.ts'

// Wind gusts as a slow random walk between calm and a strong gust.
function gusts(){
  let level=.4,target=.4,until=0
  return (t:number,dt:number)=>{
    if(t>until){target=.15+.85*Math.random()**1.6;until=t+2+Math.random()*6}
    level+=(target-level)*(1-Math.exp(-dt/1.8))
    return level
  }
}

// Events that carry user activation in WebKit. iOS ignores resume() from
// pointerdown and from anything after an await ("not processing user gesture").
export const audioGestures=['pointerup','touchend','click','keydown'] as const

// Call from inside a gesture handler: the context is created and resumed
// before the first await, while the activation still holds.
export async function citySound(world:World,trees:readonly number[][]){
  // The engine suspends its own context. A separate context lets the player
  // switch either checkbox off without suspending the other layer.
  const audio=new AudioContext()
  // control.ts awaits a second resume() after setup and reports its failure.
  audio.resume().catch(()=>{})
  const sources=soundSources(world,trees),around=surroundings(world)
  let field
  try{field=await soundField(audio)}catch(error){void audio.close();throw error}
  const loudness=.82
  const master=audio.createGain()
  master.gain.value=0
  field.node.connect(master).connect(audio.destination)
  const pool=seatPool(seats,seatStride),gust=gusts(),step=cadence()
  const habitat=birdHabitat(world.city.areas),chirp=sparrowCalls(world)
  let nextFlock=0,nextCall=0,nextDog=0,nextVoices=0,playing=false,last=0
  const rolling=new WeakSet<Vehicle>()
  const silent=()=>{
    master.gain.setTargetAtTime(0,audio.currentTime,.015)
    step(0,0)
    playing=false
  }
  // Frame callbacks stop in a background tab. Silence the output from
  // visibilitychange itself and release its listener with the context.
  const controller=new AbortController()
  document.addEventListener('visibilitychange',silent,{signal:controller.signal})
  // The pose goes every frame, so turning the head is not tied to the HUD
  // rate. Underground the street is muted; inside a vehicle it is muffled.
  const pose=(p:Player)=>field.pose([p.x,p.z,p.yaw,p.belowStreet?0:1,p.drive||p.trip?1:0])
  return {
    audio,
    close(){controller.abort();field.node.disconnect();void audio.close()},
    walk(p:Player,metres:number,dt:number){
      if(playing)pose(p)
      if(!playing||document.hidden||p.trip||p.drive||p.vertical!==0||!metres){step(0,0);return}
      const stairs=p.passage?.run(p.x,p.z)
      if(!step(metres,dt,stairs?.f.tread))return
      const kind=stairs?'stair':p.passage?'stone':stepSurface(world,p.x,p.z)
      const [frequency,gain,length]=scuff[kind]
      const strength=metres>dt*2.65?1.32:1
      field.fire(footfall(gain*strength*3,frequency,gain*strength*2,length,kind==='metal'?6:1,kind==='gravel',Math.random))
    },
    frame(p:Player,cars:readonly Vehicle[],hour:number,rain:boolean,enabled:boolean){
      if(!enabled||document.hidden){if(playing)silent();return}
      const t=audio.currentTime,dt=Math.min(.5,last?t-last:.1)
      last=t
      if(!playing){
        playing=true
        master.gain.setTargetAtTime(loudness,t,.14)
        nextFlock=t+4+Math.random()*2
        nextCall=t+.8+Math.random()
        nextVoices=t+1;nextDog=t+4
      }
      pose(p)
      const items=sources(p),{open,traffic}=around(p.x,p.z)
      const height=Math.max(0,Math.min(1,(p.y-35)/50))
      field.post(pool(soundVoices(p,items,cars,{hour,rain,open,traffic,height,
        inside:p.drive||!!p.trip,roof:p.drive||!!p.trip,gust:gust(t,dt)})))
      if(p.belowStreet)return
      if(t>nextFlock){
        const bird=habitat(p.x,p.z,items,hour,rain,Math.random)
        if(bird){
          field.fire(recordedBird(bird.p,bird.clip,Math.random))
          nextFlock=t+10+Math.random()*14
          nextCall=t+4
        }else nextFlock=t+3
      }
      const mix=ambientMix(p,items,cars,hour,rain)
      if(t>nextDog&&mix.dog.gain>.24){
        const yard=items.find(s=>s.type==='yard'&&Math.hypot(s.p[0]-p.x,s.p[1]-p.z)<38)
        if(yard)field.fire(distantCall(...yard.p,true,Math.random))
        nextDog=t+26+Math.random()*28
      }
      if(t>nextVoices&&mix.voices.gain>.16){
        const seat=items.find(s=>(s.type==='bench'||s.type==='bus_stop')&&Math.hypot(s.p[0]-p.x,s.p[1]-p.z)<13)
        if(seat)field.fire(distantCall(...seat.p,false,Math.random))
        nextVoices=t+4+Math.random()*7
      }
      if(t>nextCall){
        const bird=chirp(p.x,p.z,items,hour,rain,Math.random)
        if(bird){
          if(mix.birds.gain>.05&&Math.random()<.25)field.fire(birdCall(...bird.p,Math.random))
          else field.fire(recordedBird(bird.p,bird.clip,Math.random))
          nextCall=t+3+birdInterval(hour)*(.5+Math.random())
          nextFlock=Math.max(nextFlock,t+2.5)
        }else nextCall=t+1.5
      }
      // Horns grow with the number of moving cars in earshot; few at night.
      const moving=cars.filter(c=>Math.abs(c.speed)>2&&Math.hypot(c.x-p.x,c.z-p.z)<110)
      const day=hour>=7&&hour<22?1:.3
      if(moving.length&&Math.random()<dt*.0035*moving.length*day)
        field.fire(horn(moving[Math.floor(Math.random()*moving.length)],Math.random))
      for(const car of cars){
        if(!car.service||Math.hypot(car.x-p.x,car.z-p.z)>60)continue
        // Only a bus seen rolling hisses, not one already parked on arrival.
        if(Math.abs(car.speed)>2)rolling.add(car)
        else if(Math.abs(car.speed)<.6&&rolling.delete(car))field.fire(brakeHiss(car))
      }
    }
  }
}

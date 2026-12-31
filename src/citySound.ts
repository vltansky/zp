import {responseVolume} from './response.ts'
import {storm,type Strike} from './storm.ts'
import {underCanopy} from './platforms.ts'
import {audioGestures} from './audioGestures.ts'
export {audioGestures}
import {roadWetness} from './engineMix.ts'
import {winter} from './season.ts'
import {damp,rainfall,snowfall} from './wetness.ts'
import {streetLife,wings} from './streetLife.ts'
import {takeoffs} from './localBirds.ts'
import {cadence,stepSurface} from './stepSound.ts'
import type {Player} from './motion.ts'
import {stairSkip} from './underpass.ts'
import type {World} from './geography.ts'
import {reflections,streetAcoustics} from './streetAcoustics.ts'
import {mode,seat,seatStride,seats,shot,shotStride,soundField} from './soundField.ts'
import {streetSchedule} from './streetSounds.ts'
import {transitSchedule} from './transitSound.ts'
import {districtSound} from './districtSound.ts'
import {birdSchedule,deckRumble,thunder,sirenPass,patrolSiren,footfall,seatPool,soundSources,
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

// Call from inside a gesture handler: the context is created and resumed
// before the first await, while the activation still holds.
export async function citySound(world:World,trees:readonly number[][],existing?:AudioContext){
  // The engine suspends its own context. A separate context lets the player
  // switch either checkbox off without suspending the other layer.
  const audio=existing??new AudioContext()
  // control.ts awaits a second resume() after setup and reports its failure.
  if(!existing)audio.resume().catch(()=>{})
  const sources=soundSources(world,trees),around=surroundings(world)
  let field
  try{field=await soundField(audio)}catch(error){void audio.close();throw error}
  const loudness=winter?.32:.41
  const master=audio.createGain()
  master.gain.value=0
  if(winter){
    // Fresh snow swallows the high end of a street and most of its echo.
    const hush=audio.createBiquadFilter()
    hush.type='lowpass';hush.frequency.value=5200;hush.Q.value=.4
    field.node.connect(master).connect(hush).connect(audio.destination)
  }else field.node.connect(master).connect(audio.destination)
  const space=streetAcoustics(world),echo=reflections(audio,field.node,master)
  const pool=seatPool(seats,seatStride),gust=gusts(),step=cadence()
  const birds=birdSchedule(world,Math.random)
  const street=streetSchedule(Math.random),life=streetLife(Math.random)
  let playing=false,last=0,wet=0,side=1
  const transit=transitSchedule(Math.random,world),district=districtSound(world,Math.random)
  // Sound follows the flash at 343 m/s. Waiting here instead of in the worklet
  // keeps its voices free and drops a clap that was due in a menu.
  const claps:{at:number;strike:Strike}[]=[]
  const heardStrike=(strike:Strike)=>{if(playing)claps.push({at:audio.currentTime+strike.distance/343,strike})}
  storm.onStrike=heardStrike
  // Rare on purpose: the first after four minutes, then every ten or so.
  let siren:ReturnType<typeof sirenPass>|undefined,sirenAt=240+Math.random()*240
  const silent=()=>{
    master.gain.setTargetAtTime(0,audio.currentTime,.015)
    step(0,0)
    birds.reset();street.reset();life.reset();transit.reset();district.reset()
    claps.length=0
    playing=false
  }
  // Frame callbacks stop in a background tab. Silence the output from
  // visibilitychange itself and release its listener with the context.
  const controller=new AbortController()
  document.addEventListener('visibilitychange',silent,{signal:controller.signal})
  // The pose goes every frame, so turning the head is not tied to the HUD
  // rate. Underground the street is muted; inside a vehicle it is muffled.
  const pose=(p:Player)=>{
    const ride=p.trip?.car,c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    const vx=ride?ride.u*ride.speed:s*p.speed+c*p.side
    const vz=ride?ride.v*ride.speed:-c*p.speed+s*p.side
    field.pose([p.x,p.z,p.yaw,p.belowStreet?0:1,p.drive||p.trip?1:0,vx,vz])
  }
  return {
    audio,
    close(){
      if(storm.onStrike===heardStrike)storm.onStrike=undefined
      controller.abort();field.node.disconnect();void audio.close()
    },
    walk(p:Player,metres:number,dt:number){
      if(playing)pose(p)
      if(!playing||document.hidden||p.trip||p.drive||p.vertical!==0||!metres){step(0,0);return}
      const stairs=p.passage?.run(p.x,p.z)
      if(!step(metres,dt,stairs&&stairs.f.tread*stairSkip(metres/dt,stairs.f.tread)))return
      let indoor=!!p.passage||winter&&!!p.inClub
      if(winter)for(const room of world.rooms.values()){
        const roof=room.ceiling(p.x,p.z,p.y)
        if(roof!==undefined&&p.y<roof){indoor=true;break}
      }
      const kind=stairs?'stair':indoor?'stone':stepSurface(world,p.x,p.z)
      side=-side
      field.fire(footfall(kind,metres/dt,side,p.passage?0:damp.value,Math.random))
    },
    frame(p:Player,cars:readonly Vehicle[],hour:number,rain:boolean,enabled:boolean,drivingRush=false){
      if(!enabled||document.hidden){if(playing)silent();return}
      const t=audio.currentTime,dt=Math.min(.5,last?t-last:.1)
      last=t
      if(!playing){
        playing=true
        master.gain.setTargetAtTime(loudness,t,.14)
      }
      pose(p)
      const items=sources(p),{open,traffic}=around(p.x,p.z)
      const height=Math.max(0,Math.min(1,(p.y-35)/50))
      const room=space(p.x,p.z,p.y)
      echo(p.belowStreet?1:room.reflection*(winter?.35:1))
      const wind=gust(t,dt)*(winter?room.covered?.32:1+.25*snowfall.value:1)
      const local=p.belowStreet?undefined:district.tick(t,p,items,hour,rain,wind)
      wet=roadWetness(wet,rain?1:damp.value,dt)
      const canopy=rainfall.value>0&&world.near(p.x,p.z).details.some(o=>underCanopy(o,p.x,p.z))
      const voices=soundVoices(p,items,cars,{drivingRush,hour,rain,rainfall:rainfall.value,open,traffic,height,
        inside:p.drive||!!p.trip,roof:p.drive||!!p.trip,gust:wind,wet,time:t,covered:room.covered,canopy})
      if(local)voices.push(...local.voices)
      voices.push(...deckRumble(p.tremor))
      const nearby=p.belowStreet?undefined:street.tick(t,p,items,cars,hour,rain)
      const activity=p.belowStreet?undefined:life.tick(t,p,items,cars,hour,rain,voices,nearby)
      if(!siren&&t>sirenAt){siren=sirenPass(p,Math.random);sirenAt=t}
      const wail=siren?.at(t-sirenAt)
      if(wail)voices.push(wail)
      else if(siren){siren=undefined;sirenAt=t+420+Math.random()*480}
      // A patrol car in a chase sounds from where it drives.
      if(!p.belowStreet)for(const c of cars){
        const volume=c.dash?.siren?1:responseVolume(c,t,p)
        if(volume)voices.push(patrolSiren(c,t,p,volume))
      }
      const rows=pool(voices)
      for(let i=0;i<rows.length;i+=seatStride){
        if(rows[i+seat.mode]===mode.world&&rows[i+seat.level])
          rows[i+seat.shadow]=room.shadow(rows[i+seat.x],rows[i+seat.z])
      }
      field.post(rows)
      const fire=(events:Float32Array)=>{
        const shadows=new Float32Array(events.length/shotStride)
        for(let i=0;i<events.length;i+=shotStride)if(events[i+shot.mode]===mode.world)
          shadows[i/shotStride]=room.shadow(events[i+shot.x],events[i+shot.z])
        field.fire(events,shadows)
      }
      for(let i=claps.length;i--;)if(t>=claps[i].at){
        const {strike}=claps.splice(i,1)[0]
        if(!p.belowStreet)fire(thunder(p,strike,Math.random))
      }
      if(p.belowStreet){birds.reset();street.reset();life.reset();transit.reset();district.reset();return}
      if(activity?.takeoff)fire(activity.takeoff)
      for(const {x,z,count} of takeoffs.splice(0))if(Math.hypot(x-p.x,z-p.z)<45)fire(wings(x,z,Math.random,count))
      if(activity?.latch)fire(activity.latch)
      if(activity?.phrase)fire(activity.phrase)
      if(activity?.quiet)birds.reset()
      const call=activity?.quiet||winter?undefined:birds.tick(t,p,items,hour,rain)
      if(call)fire(call)
      if(nearby)fire(nearby)
      if(local?.shots)fire(local.shots)
      const events=transit.tick(t,p,cars)
      if(events)fire(events)
    }
  }
}

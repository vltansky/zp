// The game's own stations as heard in the scene: in the cabin, muffled from
// the car left at the kerb, from the driver's seat of a bus or in earphones.
// radio.ts owns the menu, the live streams and the choice of station. It gets
// this module from control.ts, so the title screen does not load a composer.
import {audioGestures} from './audioGestures.ts'
import {clamp} from './geography.ts'
import {device} from './deviceProfile.ts'
import {onAir} from './radioDeck.ts'
import {tuningStatic,sampleRate} from './radioVoices.ts'
import {hostLine,stations} from './radioStations.ts'
import type {Player} from './motion.ts'

type Ear=Pick<Player,'x'|'z'|'yaw'|'view'|'drive'|'belowStreet'>&{trip?:unknown}
export type Heard={place:'cabin'|'transit'|'earphones'|'parked'|'none';gain:number;cut:number;pan:number}

// Where the radio is and how it reaches the ears. `parked` is the car left
// behind; `earphones` means the player turned the radio on while on foot.
const reach=45
export function hearing(ear:Ear,parked:readonly [number,number]|undefined,earphones:boolean):Heard{
  if(ear.drive)return {place:'cabin',gain:1,cut:14000,pan:0}
  if(earphones)return {place:'earphones',gain:.8,cut:15000,pan:0}
  // The driver plays it quietly, ahead of the passengers.
  if(ear.trip)return {place:'transit',gain:.17,cut:2600,pan:-.5*Math.sin(ear.view)}
  if(parked){
    const dx=parked[0]-ear.x,dz=parked[1]-ear.z,d=Math.hypot(dx,dz)
    if(d<reach){
      const yaw=ear.yaw+ear.view,right=(dx*Math.cos(yaw)+dz*Math.sin(yaw))/Math.max(d,.01)
      return {place:'parked',gain:.42*3/Math.max(d,3)*clamp((reach-d)/18,0,1)*(ear.belowStreet?.12:1),
        cut:1500/(1+d/28),pan:.8*right*Math.min(1,d/2)}
    }
  }
  return {place:'none',gain:0,cut:1500,pan:0}
}

// Minibus drivers prefer dance music, bus and trolleybus drivers folk pop.
export const driverStation=(service:{coach?:unknown;trolleybus?:unknown;trolley?:unknown}|undefined)=>
  service?.coach||service?.trolleybus||service?.trolley?'shovkovytsia':'proizd'

export type Moment={kind:'track'|'host';station:string;text:string}
// One audio context for all own stations. It resumes inside a gesture,
// suspends while silent or hidden and closes with the music switch.
export function ownRadio(tell:(moment:Moment)=>void,reserved?:AudioContext){
  // Matches the live streams, which play at a volume of 0.14.
  const loudness=.2
  let ctx:AudioContext|undefined,out:GainNode,muffle:BiquadFilterNode,side:StereoPannerNode,hiss:AudioBuffer
  let show:ReturnType<typeof onAir>|undefined,playing='',level=0,rest=0,hour=12,weather='Clear'
  const used:string[]=[]
  const wake=()=>{
    if(ctx&&show&&level>0&&!document.hidden&&ctx.state!=='running')void ctx.resume().catch(()=>{})
  }
  const unlock=()=>{
    if(!ctx){
      try{ctx=reserved??new AudioContext();reserved=undefined}catch{return}// No WebAudio leaves the live streams.
      out=ctx.createGain();muffle=ctx.createBiquadFilter();side=ctx.createStereoPanner()
      out.gain.value=0;muffle.frequency.value=14000;muffle.Q.value=.5
      muffle.connect(side).connect(out).connect(ctx.destination)
      const data=tuningStatic()
      hiss=ctx.createBuffer(1,data.length,sampleRate)
      hiss.copyToChannel(data,0)
      // WebKit accepts only a resume() made inside the gesture itself.
      void ctx.resume().catch(()=>{})
      begin()
    }else wake()
  }
  // Chrome logs a warning for a context made before the first gesture.
  const gesture=()=>{if(playing)unlock();else wake()}
  for(const type of audioGestures)window.addEventListener(type,gesture,{capture:true})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void ctx?.suspend();else wake()})
  const begin=()=>{
    show?.stop();show=undefined
    const station=stations.find(s=>s.id===playing)
    if(!ctx||!station)return
    show=onAir(ctx,muffle,station,!device.mobile,cue=>{
      if(cue.kind==='track'){tell({kind:'track',station:station.name,text:cue.title});return}
      const text=hostLine(station,hour,weather,used,Math.random)
      used.push(text)
      if(used.length>8)used.shift()
      tell({kind:'host',station:station.name,text})
    })
  }
  return {
    get playing(){return playing},
    play(id:string,dial:boolean){
      if(id===playing)return
      playing=id
      if(!ctx&&navigator.userActivation?.hasBeenActive)unlock();else begin()
      if(!dial||!ctx)return
      const source=ctx.createBufferSource(),gain=ctx.createGain()
      source.buffer=hiss;gain.gain.value=.4
      source.connect(gain).connect(muffle)
      source.onended=()=>gain.disconnect()
      source.start()
      wake()
    },
    place(heard:Heard,quiet:boolean,at:{hour:number;weather:string}){
      hour=at.hour;weather=at.weather
      const next=quiet?0:heard.gain*loudness
      if(ctx){
        const t=ctx.currentTime
        out.gain.setTargetAtTime(next,t,.09)
        muffle.frequency.setTargetAtTime(heard.cut,t,.09)
        side.pan.setTargetAtTime(heard.pan,t,.06)
      }
      if(next>0){
        clearTimeout(rest);rest=0;level=next
        wake()
      }else if(level){
        level=0
        // Let the fade finish, then stop paying for silence.
        rest=window.setTimeout(()=>{if(!level)void ctx?.suspend()},700)
      }
    },
    stop(){
      playing='';show?.stop();show=undefined
      void ctx?.suspend()
    },
    close(){
      playing='';show?.stop();show=undefined;level=0
      clearTimeout(rest)
      void reserved?.close();reserved=undefined
      void ctx?.close();ctx=undefined
    }
  }
}
export const ownStations=stations.map(({id,name})=>({id,name}))

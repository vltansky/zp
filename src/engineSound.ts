// Recorded petrol engines with procedural tyre noise. See assets/audio-CREDITS.txt.
import recordings from '../assets/engine-loops.json' with {type:'json'}
import {recordingRate,samples} from './recordings.ts'
import starter from '../assets/starter.json' with {type:'json'}
import overrun from '../assets/overrun.json' with {type:'json'}
import {clamp,type World} from './geography.ts'
import {reflections,streetAcoustics} from './streetAcoustics.ts'
import {cabinEvents} from './cabinSound.ts'
import {damp} from './wetness.ts'

// Final drive times gear ratio, folded into crank rpm per m/s. Taken so
// the upshift points of handling.ts (9, 17 and 26 m/s) land near 4500 rpm.
const rpmPerSpeed=[0,500,265,173,118]
export const idleRpm=850,redline=6000

export type EngineInput={
  speed:number;gear:number;throttle:number;shifting:boolean;skid:number;drive:boolean;audible:boolean
  model?:number;surface?:string;wet?:boolean;joints?:number;wheelImpact?:number;wetness?:number
  grade?:number;acceleration?:number;steer?:number;handbrake?:boolean
  iron?:boolean;distance?:number;wheelbase?:number;pose?:{x:number;z:number;y:number}
}

// Broadband tread noise and a higher spray layer. Loose surfaces absorb
// most spray. The timbres and levels are estimates for the cabin.
const asphalt=[.033,360,1] as const
const tread=new Map<string,readonly [level:number,band:number,spray:number]>([
  ['concrete',[.04,465,1]],['plates',[.046,405,1]],['pavers',[.064,295,.77]],
  ['bridge',[.043,270,1]],['metal',[.048,710,1]],
  ['gravel',[.064,830,.35]],['compacted',[.055,490,.42]],
  ['earth',[.047,265,.25]],['grass',[.037,560,.16]],['sand',[.042,385,.12]]
])

// Approximate pipe and intake resonances in garage order (2107, 2109,
// Tavria, Nexia, 968). The last car has a rougher air-cooled V4.
const profiles=[
  [115,510,.18],[140,660,.12],[165,780,.16],[125,560,.08],[105,880,.32]
] as const

// Target levels and frequencies for one frame. Throttle opens the filter
// and lifts the level more than the pitch, which is what reads as load.
export function engineMix({speed,gear,throttle,shifting,skid,drive,audible,handbrake,model=2,surface,wet,joints=0,wheelImpact=0,grade=0,acceleration=0,wetness=0}:EngineInput,lastJoints=joints){
  const on=drive&&audible
  const [pipe,air,roughness]=profiles[model]??profiles[2]
  const load=clamp(throttle,0,1)
  // A gear change briefly frees the crank: revs fall and load drops.
  const turning=Math.abs(speed)*(rpmPerSpeed[gear]??rpmPerSpeed[1])*(shifting?.97:1)
  const rpm=clamp(Math.max(idleRpm+load*650,turning),idleRpm,redline)
  const firing=rpm/30
  // While engaged, road speed fixes crank pitch. Grade and the smoothed
  // longitudinal acceleration from handling alter cylinder load instead.
  const pull=clamp(Math.sign(speed)*(grade*2.4+.022*acceleration),-.43,.43)
  const effort=shifting?.08:load*(1+pull)
  const coast=shifting?0:(1-load)**2*clamp((rpm-1050)/850,0,1)
  const wind=on?clamp(Math.abs(speed)/36,0,1)**2:0
  const moving=on?clamp(Math.abs(speed)/20,0,1):0
  const [level,band,spray]=tread.get(surface??'')??asphalt
  return {
    rpm,firing,pipe,air,roughness,coast,wind,
    // Older dashboards resonate at idle, then settle above 1400 rpm.
    rattle:on?roughness*.089*clamp((1400-rpm)/550,0,1):0,
    level:on?.041+.064*effort+.014*(rpm-idleRpm)/(redline-idleRpm):0,
    cutoff:580+firing*(3+10*effort),
    intake:on?.012+.095*effort*Math.min(1,rpm/3000):0,
    roll:level*Math.sqrt(moving),
    rollBand:band+moving*370,
    spray:.024*spray*moving*(wet?1:clamp(wetness,0,1)),
    // The shared distance counter may advance several times in a slow
    // frame. Do not replay a backlog of knocks on resuming the game.
    knock:joints>lastJoints?(.27+.085*wheelImpact)*Math.sqrt(moving):0,
    // Brake friction is audible even when the tyres have grip.
    brake:handbrake?.095*Math.sqrt(clamp(moving*2,0,1)):0,
    // Squeal only on a paved slide; handling.ts already sets skid to zero off the road.
    squeal:on?.05*clamp(skid,0,1)**1.5:0,
    squealBand:1250+900*clamp(skid,0,1)
  }
}

// The clips contain a whole number of firing cycles. Keep their playback
// rates proportional so the layers track the same crank during a shift.
export const engineBands=recordings.map(({frames,cycles})=>cycles*recordingRate*30/frames)
export function bandGain(index:number,rpm:number){
  const centre=engineBands[index]
  const neighbour=engineBands[index+(rpm<centre?-1:1)]
  if(!neighbour)return 1
  const blend=clamp((rpm-centre)/(neighbour-centre),0,1)
  return Math.cos(blend*Math.PI/2)
}

export function roadWetness(previous:number,rain:number,dt:number){
  return Math.max(rain,previous*Math.exp(-dt/38))
}

// Consume a drive transition even if muted. Resuming a suspended context
// or returning to the tab is never a second turn of the key.
export function ignition(){
  let driving=false
  return (drive:boolean,audible:boolean)=>{
    const start=drive&&!driving&&audible
    driving=drive
    return start
  }
}

export function engineSound(audio:AudioContext,world?:World){
  const room=world&&streetAcoustics(world)
  const out=audio.createGain()
  out.gain.value=1
  out.connect(audio.destination)
  const note=audio.createGain(),low=audio.createBiquadFilter(),pipe=audio.createBiquadFilter()
  low.type='lowpass';low.Q.value=-3
  pipe.type='peaking';pipe.Q.value=1.25;pipe.gain.value=5
  note.gain.value=0
  const motor=audio.createGain(),intake=audio.createBiquadFilter(),breath=audio.createGain()
  intake.type='bandpass';intake.Q.value=.8;breath.gain.value=0
  motor.connect(pipe).connect(low).connect(note).connect(out)
  motor.connect(intake).connect(breath).connect(out)
  const echo=room&&reflections(audio,note,out)
  const dash=audio.createBiquadFilter(),rattle=audio.createGain()
  dash.type='bandpass';dash.Q.value=4;rattle.gain.value=0
  motor.connect(dash).connect(rattle).connect(out)
  const start=audio.currentTime+.02
  const turnKey=ignition(),crank=samples(starter),key=audio.createGain()
  const clip=audio.createBuffer(1,crank.length,recordingRate)
  clip.getChannelData(0).set(crank)
  key.gain.value=.074;key.connect(out)
  let starterVoice:AudioBufferSourceNode|undefined,started=-Infinity
  // A separate closed-throttle take fades in above idle. Match crank
  // speed throughout so a pedal lift never causes a sudden pitch step.
  const layers=[...recordings,overrun].map(({pcm,cycles,frames},i)=>{
    const rpm=cycles*recordingRate*30/frames
    const data=samples(pcm),source=audio.createBufferSource(),gain=audio.createGain()
    source.buffer=audio.createBuffer(1,data.length,recordingRate)
    source.buffer.getChannelData(0).set(data)
    source.loop=true
    source.playbackRate.value=idleRpm/rpm
    gain.gain.value=i===0?1:0
    source.connect(gain).connect(motor)
    source.start(start)
    return {source,gain,rpm}
  })
  const noise=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  const loop=(band:number,q:number)=>{
    const src=audio.createBufferSource();src.buffer=noise;src.loop=true
    const f=audio.createBiquadFilter();f.type='bandpass';f.frequency.value=band;f.Q.value=q
    const g=audio.createGain();g.gain.value=0
    src.connect(f).connect(g).connect(out)
    src.start(0,Math.random()*2)
    return {f,g}
  }
  const squeal=loop(1400,9),brake=loop(720,1.8)
  const rolling=loop(360,.75),spray=loop(3150,.9),wind=loop(830,.52)
  // Reuse a filtered noise stream per impact type. Audio-clock envelopes
  // keep the attack sharp even at low frame rates.
  const strikes={suspension:loop(145,1.15),dash:loop(460,2.2),stone:loop(1800,1.6),
    relay:loop(1200,2.8),metal:loop(2100,9)}
  const events=cabinEvents((part,level,hz)=>{
    const {f,g}=strikes[part],t=audio.currentTime
    f.frequency.setValueAtTime(hz,t)
    g.gain.cancelScheduledValues(t)
    g.gain.setTargetAtTime(level,t,.001)
    g.gain.setTargetAtTime(0,t+.004,part==='suspension'?.021:part==='metal'?.017:.006)
  })
  let wetness=0,nextProbe=0
  let wobble=0,lastJoints:number|undefined
  return {
    frame(input:EngineInput,dt:number){
      wetness=roadWetness(wetness,input.wet?1:damp.value,dt)
      const m=engineMix({...input,wetness},lastJoints),t=audio.currentTime
      const active=input.audible&&audio.state==='running'
      if(turnKey(input.drive,active)){
        started=t
        const source=audio.createBufferSource()
        source.buffer=clip
        source.playbackRate.value=.97+Math.random()*.06
        source.connect(key)
        source.start(t)
        starterVoice=source
      }
      if(starterVoice&&(!input.drive||!active||t-started>2)){
        starterVoice.stop()
        starterVoice=undefined;started=-Infinity
      }
      // Bring in the running engine as the first cylinders catch. If the
      // driver pulls away straight away, let the revs respond immediately.
      const catchUp=clamp(Math.max((t-started-.38)/.45,Math.abs(input.speed)/2),0,1)
      if(room&&echo&&input.pose&&input.drive&&input.audible&&t>=nextProbe){
        const {x,z,y}=input.pose
        echo(room(x,z,y).reflection)
        nextProbe=t+.12
      }
      events(input,dt,m.knock)
      lastJoints=input.joints
      rolling.g.gain.setTargetAtTime(m.roll,t,.055)
      rolling.f.frequency.setTargetAtTime(m.rollBand,t,.06)
      spray.g.gain.setTargetAtTime(m.spray,t,.07)
      wind.g.gain.setTargetAtTime(.035*m.wind,t,.19)
      wind.f.frequency.setTargetAtTime(620+700*m.wind,t,.16)
      dash.frequency.setTargetAtTime(280+m.air*.28,t,.12)
      rattle.gain.setTargetAtTime(m.rattle*catchUp,t,.075)
      wobble+=dt*7.3
      const response=input.shifting?.095:.065
      layers.forEach(({source,gain,rpm},i)=>{
        source.playbackRate.setTargetAtTime(m.rpm/rpm,t,response)
        const blend=m.coast*1.19
        const weight=i===recordings.length?Math.sin(blend):bandGain(i,m.rpm)*Math.cos(blend)
        gain.gain.setTargetAtTime(weight,t,response)
      })
      pipe.gain.setTargetAtTime(2+18*m.roughness,t,.05)
      pipe.frequency.setTargetAtTime(m.pipe,t,.05)
      low.frequency.setTargetAtTime(m.cutoff,t,.06)
      note.gain.setTargetAtTime(m.level*catchUp,t,.045)
      breath.gain.setTargetAtTime(m.intake*catchUp,t,.045)
      intake.frequency.setTargetAtTime(m.air+m.firing*2,t,.1)
      brake.g.gain.setTargetAtTime(m.brake,t,.025)
      brake.f.frequency.setTargetAtTime(620+450*Math.min(Math.abs(input.speed)/16,1),t,.04)
      squeal.g.gain.setTargetAtTime(m.squeal,t,.04)
      squeal.f.frequency.setTargetAtTime(m.squealBand*(1+.04*Math.sin(wobble)),t,.03)
    }
  }
}

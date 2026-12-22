// Procedural engine and tyre sound for the player's car. Synthesized
// impressions, not recordings of these models: a four-stroke four fires
// twice per crank turn, so the firing note sits at rpm / 30 Hz.
import {clamp} from './geography.ts'

// Final drive times gear ratio, folded into crank rpm per m/s. Taken so
// the upshift points of handling.ts (9, 17 and 26 m/s) land near 4500 rpm.
const rpmPerSpeed=[0,500,265,173,118]
export const idleRpm=850,redline=6000

export type EngineInput={
  speed:number;gear:number;throttle:number;shifting:boolean;skid:number;drive:boolean;audible:boolean
  surface?:string;wet?:boolean;joints?:number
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

// Target levels and frequencies for one frame. Throttle opens the filter
// and lifts the level more than the pitch, which is what reads as load.
export function engineMix({speed,gear,throttle,shifting,skid,drive,audible,surface,wet,joints=0}:EngineInput,lastJoints=joints){
  const on=drive&&audible
  const load=clamp(throttle,0,1)
  // A gear change briefly frees the crank: revs fall and load drops.
  const turning=Math.abs(speed)*(rpmPerSpeed[gear]??rpmPerSpeed[1])*(shifting?.82:1)
  const rpm=clamp(Math.max(idleRpm+load*650*(Math.abs(speed)<1?1:0),turning),idleRpm,redline)
  const firing=rpm/30
  const effort=shifting?.15:load
  const moving=on?clamp(Math.abs(speed)/20,0,1):0
  const [level,band,spray]=tread.get(surface??'')??asphalt
  return {
    rpm,firing,
    level:on?.032+.026*effort+.012*(rpm-idleRpm)/(redline-idleRpm):0,
    cutoff:380+firing*(2.6+5*effort),
    intake:on?.006+.016*effort*Math.min(1,rpm/3000):0,
    roll:level*Math.sqrt(moving),
    rollBand:band+moving*370,
    spray:wet?.024*spray*moving:0,
    // The shared distance counter may advance several times in a slow
    // frame. Do not replay a backlog of knocks on resuming the game.
    knock:joints>lastJoints?.27*Math.sqrt(moving):0,
    // Squeal only on a paved slide; handling.ts already sets skid to zero off the road.
    squeal:on?.05*clamp(skid,0,1)**1.5:0,
    squealBand:1250+900*clamp(skid,0,1)
  }
}

export function engineSound(audio:AudioContext){
  const out=audio.createGain()
  out.gain.value=1
  out.connect(audio.destination)
  // Two detuned saws for the exhaust note and a sub at half crank order
  // for the uneven beat of a small engine at idle.
  const note=audio.createGain(),low=audio.createBiquadFilter()
  low.type='lowpass';low.Q.value=1.6
  note.gain.value=0
  const saws=[1,1.006].map(detune=>{
    const o=audio.createOscillator();o.type='sawtooth'
    const g=audio.createGain();g.gain.value=.5
    o.connect(g).connect(low)
    return {o,detune}
  })
  const sub=audio.createOscillator(),subGain=audio.createGain()
  sub.type='triangle';subGain.gain.value=.7
  sub.connect(subGain).connect(low)
  low.connect(note).connect(out)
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
  const intake=loop(900,.7),squeal=loop(1400,9)
  const rolling=loop(360,.75),spray=loop(3150,.9),knock=loop(145,1.15)
  for(const {o} of saws)o.start()
  sub.start()
  let wobble=0,lastJoints:number|undefined
  return {
    frame(input:EngineInput,dt:number){
      const m=engineMix(input,lastJoints),t=audio.currentTime
      lastJoints=input.joints
      rolling.g.gain.setTargetAtTime(m.roll,t,.055)
      rolling.f.frequency.setTargetAtTime(m.rollBand,t,.06)
      spray.g.gain.setTargetAtTime(m.spray,t,.07)
      // Envelope the low rumble at a joint without allocating a source
      // per impact. Time the decay on the audio clock, even at low FPS.
      if(m.knock){
        const gain=knock.g.gain
        gain.setTargetAtTime(m.knock,t,.002)
        gain.setTargetAtTime(0,t+.007,.018)
      }
      wobble+=dt*7.3
      for(const {o,detune} of saws)o.frequency.setTargetAtTime(m.firing*detune,t,.05)
      sub.frequency.setTargetAtTime(m.firing/2,t,.05)
      low.frequency.setTargetAtTime(m.cutoff,t,.06)
      note.gain.setTargetAtTime(m.level,t,.12)
      intake.g.gain.setTargetAtTime(m.intake,t,.1)
      intake.f.frequency.setTargetAtTime(500+m.firing*4,t,.1)
      squeal.g.gain.setTargetAtTime(m.squeal,t,.04)
      squeal.f.frequency.setTargetAtTime(m.squealBand*(1+.04*Math.sin(wobble)),t,.03)
    }
  }
}

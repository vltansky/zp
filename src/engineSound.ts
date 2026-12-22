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
  model?:number;surface?:string;wet?:boolean;joints?:number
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
export function engineMix({speed,gear,throttle,shifting,skid,drive,audible,model=2,surface,wet,joints=0}:EngineInput,lastJoints=joints){
  const on=drive&&audible
  const [pipe,air,roughness]=profiles[model]??profiles[2]
  const load=clamp(throttle,0,1)
  // A gear change briefly frees the crank: revs fall and load drops.
  const turning=Math.abs(speed)*(rpmPerSpeed[gear]??rpmPerSpeed[1])*(shifting?.82:1)
  const rpm=clamp(Math.max(idleRpm+load*650,turning),idleRpm,redline)
  const firing=rpm/30
  const effort=shifting?.15:load
  const moving=on?clamp(Math.abs(speed)/20,0,1):0
  const [level,band,spray]=tread.get(surface??'')??asphalt
  return {
    rpm,firing,pipe,air,roughness,
    level:on?.026+.035*effort+.009*(rpm-idleRpm)/(redline-idleRpm):0,
    cutoff:265+firing*(2.4+5*effort),
    intake:on?.008+.038*effort*Math.min(1,rpm/3000):0,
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
  // One two-revolution cycle, with four pressure pulses of slightly
  // different strengths. Fixed phase keeps the exhaust orders together.
  const real=new Float32Array(81),imag=new Float32Array(real.length)
  for(let i=1;i<real.length;i++){
    const weight=1/(1+(i/15)**2)
    for(const [cylinder,strength] of [1,.77,.91,.7].entries()){
      const phase=i*cylinder*Math.PI/2
      real[i]+=weight*strength*Math.cos(phase)
      imag[i]+=weight*strength*Math.sin(phase)
    }
  }
  const crank=audio.createOscillator()
  crank.setPeriodicWave(audio.createPeriodicWave(real,imag))
  const note=audio.createGain(),low=audio.createBiquadFilter(),pipe=audio.createBiquadFilter()
  low.type='lowpass';low.Q.value=-3
  pipe.type='peaking';pipe.Q.value=1.25;pipe.gain.value=7
  note.gain.value=0
  crank.connect(pipe).connect(low).connect(note).connect(out)
  crank.start()
  const noise=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  const loop=(band:number,q:number,destination:AudioNode=out)=>{
    const src=audio.createBufferSource();src.buffer=noise;src.loop=true
    const f=audio.createBiquadFilter();f.type='bandpass';f.frequency.value=band;f.Q.value=q
    const g=audio.createGain();g.gain.value=0
    src.connect(f).connect(g).connect(destination)
    src.start(0,Math.random()*2)
    return {f,g}
  }
  // Each firing also pushes a burst of turbulent air through the intake.
  const breath=audio.createGain()
  breath.gain.value=.55
  crank.connect(breath.gain)
  breath.connect(out)
  const intake=loop(900,.85,breath),squeal=loop(1400,9)
  const rolling=loop(360,.75),spray=loop(3150,.9),knock=loop(145,1.15)
  // Slow, irregular combustion variation is most apparent at idle.
  const flutter=audio.createGain()
  const drift=audio.createBufferSource()
  drift.buffer=noise;drift.loop=true;drift.playbackRate.value=12/audio.sampleRate
  drift.connect(flutter).connect(crank.detune)
  drift.start()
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
      crank.frequency.setTargetAtTime(m.firing/4,t,input.shifting?.09:.055)
      flutter.gain.setTargetAtTime(m.roughness*(40+180*idleRpm/m.rpm),t,.08)
      pipe.frequency.setTargetAtTime(m.pipe,t,.05)
      low.frequency.setTargetAtTime(m.cutoff,t,.06)
      note.gain.setTargetAtTime(m.level,t,.045)
      intake.g.gain.setTargetAtTime(m.intake,t,.045)
      intake.f.frequency.setTargetAtTime(m.air+m.firing*2,t,.1)
      squeal.g.gain.setTargetAtTime(m.squeal,t,.04)
      squeal.f.frequency.setTargetAtTime(m.squealBand*(1+.04*Math.sin(wobble)),t,.03)
    }
  }
}

// Recorded petrol engines with procedural tyre noise. See assets/audio-CREDITS.txt.
import recordings from '../assets/engine-loops.json' with {type:'json'}
import {recordingRate,samples} from './recordings.ts'
import starter from '../assets/starter.json' with {type:'json'}
import overrun from '../assets/overrun.json' with {type:'json'}
import {gripReturn,engineMix,idleRpm,redline,roadWetness,type EngineInput} from './engineMix.ts'
export {engineMix,idleRpm,redline,roadWetness,type EngineInput}
import type {World} from './geography.ts'
import {clamp} from './planar.ts'
import {reflections,streetAcoustics} from './streetAcoustics.ts'
import {cabinEvents} from './cabinSound.ts'
import {crashSound} from './crashSound.ts'
import {impacts} from './impact.ts'
import {damp} from './wetness.ts'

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
  // Lower the engine and starter only. Brakes, impacts and tyres remain audible.
  const engine=audio.createGain()
  engine.connect(out)
  let dipped=false
  const note=audio.createGain(),low=audio.createBiquadFilter(),pipe=audio.createBiquadFilter()
  low.type='lowpass';low.Q.value=-3
  pipe.type='peaking';pipe.Q.value=1.25;pipe.gain.value=5
  note.gain.value=0
  const motor=audio.createGain(),intake=audio.createBiquadFilter(),breath=audio.createGain()
  intake.type='bandpass';intake.Q.value=.8;breath.gain.value=0
  motor.connect(pipe).connect(low).connect(note).connect(engine)
  motor.connect(intake).connect(breath).connect(engine)
  // Soft saturation adds harmonics tied to the recorded crank, with a
  // broad midrange resonance that follows the firing rate between gears.
  const drive=audio.createWaveShaper(),body=audio.createBiquadFilter(),growl=audio.createGain()
  drive.curve=Float32Array.from({length:1025},(_,i)=>Math.tanh(5*(i/512-1)))
  body.type='bandpass';body.Q.value=.85
  growl.gain.value=0
  motor.connect(drive).connect(body).connect(growl).connect(engine)
  const echo=room&&reflections(audio,note,engine)
  const dash=audio.createBiquadFilter(),rattle=audio.createGain()
  dash.type='bandpass';dash.Q.value=4;rattle.gain.value=0
  motor.connect(dash).connect(rattle).connect(engine)
  const start=audio.currentTime+.02
  const turnKey=ignition(),crank=samples(starter),key=audio.createGain()
  const clip=audio.createBuffer(1,crank.length,recordingRate)
  clip.getChannelData(0).set(crank)
  key.gain.value=.074;key.connect(engine)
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
  // Narrow resonances in the shared noise keep a rough edge to the pad
  // squeak and a lower voice under the harsher tread hiss.
  const pads=loop(2650,86),rubber=loop(920,32)
  const squeal=loop(1400,9),brake=loop(720,1.8)
  const rolling=loop(360,.75),spray=loop(3150,.9),wind=loop(830,.52)
  // Reuse the tyre hiss and its noise buffer. Allocate the pan and blade
  // filter only on first contact, never per splash or per stroke.
  let pan:StereoPannerNode|undefined,blade:ReturnType<typeof loop>|undefined
  let direction=0
  // Reuse a filtered noise stream per impact type. Audio-clock envelopes
  // keep the attack sharp even at low frame rates.
  const strikes={suspension:loop(145,1.15),dash:loop(460,2.2),stone:loop(1800,1.6),
    relay:loop(1200,2.8),metal:loop(2100,9)}
  // One short-lived voice, sharing the tyre noise buffer. Rescheduling its
  // stop also silences it if the game stops producing frames mid-scrape.
  function metalSlide(){
    const source=audio.createBufferSource(),band=audio.createBiquadFilter()
    const level=audio.createGain(),pan=audio.createStereoPanner()
    source.buffer=noise;source.loop=true
    band.type='bandpass';band.Q.value=5
    level.gain.value=0
    source.connect(band).connect(level).connect(pan).connect(out)
    source.onended=()=>{pan.disconnect();if(slide?.source===source)slide=undefined}
    source.start()
    return {source,band,level,pan}
  }
  let slide:ReturnType<typeof metalSlide>|undefined
  const crash=crashSound(audio,out),hits=impacts()
  const events=cabinEvents((part,level,hz,ratchet)=>{
    const {f,g}=strikes[part],t=audio.currentTime
    f.frequency.cancelScheduledValues(t)
    f.frequency.setValueAtTime(hz,t)
    g.gain.cancelScheduledValues(t)
    g.gain.setTargetAtTime(level,t,.001)
    g.gain.setTargetAtTime(0,t+.004,part==='suspension'?.021:part==='metal'?.017:.006)
    // Schedule the teeth on the audio clock so slow frames cannot bunch them up.
    if(ratchet)for(let i=1;i<=2;i++){
      const at=t+i*.032
      f.frequency.setValueAtTime(hz+i*165,at)
      g.gain.setTargetAtTime(level*(1-.18*i),at,.001)
      g.gain.setTargetAtTime(0,at+.003,.005)
    }
  })
  const exhaust=loop(180,1.2)
  let loaded=false,nextPop=0
  const recovered=gripReturn()
  const chirp=loop(1600,6)
  let wetness=0,nextProbe=0
  let wobble=0,lastJoints:number|undefined
  return {
    speech(active:boolean){
      if(active===dipped)return false
      dipped=active
      engine.gain.setTargetAtTime(active?.45:1,audio.currentTime,active?.055:.35)
      return active&&audio.state==='running'
    },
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
      // One soft exhaust pulse on a real lift, never during a shift.
      if(loaded&&active&&input.drive&&!input.shifting&&input.throttle<.15&&m.rpm>3000&&t>nextPop){
        exhaust.f.frequency.setValueAtTime(m.pipe*1.7,t)
        exhaust.f.frequency.exponentialRampToValueAtTime(m.pipe*.8,t+.065)
        exhaust.g.gain.setTargetAtTime(.17,t,.002)
        exhaust.g.gain.setTargetAtTime(0,t+.011,.019)
        nextPop=t+.45
      }
      loaded=active&&input.drive&&!input.shifting&&input.throttle>.65
      events(input,dt,m.knock)
      const hit=hits(input.impact)
      if(hit&&active)crash(hit)
      if(input.scrape&&active&&input.drive){
        const {speed,pan}=input.scrape
        const voice=slide??=metalSlide()
        voice.pan.pan.setTargetAtTime(pan*.8,t,.018)
        voice.band.frequency.setTargetAtTime(1300+Math.min(1900,speed*75),t,.025)
        voice.level.gain.cancelScheduledValues(t)
        voice.level.gain.setTargetAtTime(Math.min(.14,speed*.008),t,.012)
        voice.level.gain.setTargetAtTime(0,t+.075,.025)
        voice.source.stop(t+.22)
      }else if(slide){
        slide.level.gain.cancelScheduledValues(t)
        slide.level.gain.setTargetAtTime(0,t,.012)
        slide.source.stop(t+.055)
        slide=undefined
      }
      lastJoints=input.joints
      rolling.g.gain.setTargetAtTime(m.roll,t,.055)
      rolling.f.frequency.setTargetAtTime(m.rollBand,t,.06)
      const rain=active&&input.drive?input.pose?.roadContact?.rain:undefined
      const speed=Math.min(1,Math.abs(input.speed)/17)
      const left=(rain?.left??0)*speed,right=(rain?.right??0)*speed
      const splash=Math.max(left,right)
      if(splash&&!pan){
        pan=audio.createStereoPanner()
        spray.g.disconnect(out)
        spray.g.connect(pan).connect(out)
      }
      pan?.pan.setTargetAtTime(.83*(right-left),t,.025)
      spray.g.gain.setTargetAtTime(m.spray+.078*splash,t,splash?.012:.07)
      if(pan)spray.f.frequency.setTargetAtTime(3150-1850*splash,t,.025)
      const sweep=input.outside?0:rain?.sweep??0
      if(sweep||direction){
        blade??=loop(570,1.6)
        const sign=Math.sign(sweep),rate=Math.abs(sweep)
        const level=blade.g.gain
        level.cancelScheduledValues(t)
        const reversal=direction&&sign!==direction&&rain&&!input.outside
        if(reversal){
          level.setTargetAtTime(.063,t,.002)
        }
        blade.f.frequency.setTargetAtTime((sweep<0?410:570)+rate*220+230*(1-damp.value),t,.03)
        level.setTargetAtTime(.036*rate,reversal?t+.009:t,.014)
        // Silence even if the tab stops producing frames mid-stroke.
        level.setTargetAtTime(0,t+.12,.035)
        direction=sign
      }
      wind.g.gain.setTargetAtTime(m.wind,t,.12)
      wind.f.frequency.setTargetAtTime(m.windBand,t,.16)
      dash.frequency.setTargetAtTime(280+m.air*.28,t,.12)
      rattle.gain.setTargetAtTime(m.rattle*catchUp,t,.075)
      wobble+=dt*7.3
      const response=input.desktop?(input.shifting?.022:.032):(input.shifting?.038:.045)
      layers.forEach(({source,gain,rpm},i)=>{
        source.playbackRate.setTargetAtTime(m.rpm/rpm,t,response)
        const blend=m.coast*1.19
        const weight=i===recordings.length?Math.sin(blend):bandGain(i,m.rpm)*Math.cos(blend)
        gain.gain.setTargetAtTime(weight,t,response)
      })
      pipe.gain.setTargetAtTime(2+18*m.roughness+2*m.coast,t,.05)
      pipe.frequency.setTargetAtTime(m.pipe,t,.05)
      low.frequency.setTargetAtTime(m.cutoff,t,.06)
      body.frequency.setTargetAtTime(m.pipe+2*m.firing,t,response)
      growl.gain.setTargetAtTime(.044*m.growl*catchUp,t,m.growl?.045:.022)
      note.gain.setTargetAtTime(m.level*(1-.15*m.growl)*catchUp,t,.045)
      breath.gain.setTargetAtTime(m.intake*catchUp,t,.025)
      intake.frequency.setTargetAtTime(m.air+m.firing*2,t,.1)
      brake.g.gain.setTargetAtTime(m.brake,t,.025)
      brake.f.frequency.setTargetAtTime(m.brakeBand,t,.04)
      // Hysteresis separates grip recovery from small fluctuations in scrub.
      if(recovered(input,active)){
        chirp.f.frequency.setValueAtTime(1880,t)
        chirp.f.frequency.exponentialRampToValueAtTime(920,t+.075)
        chirp.g.gain.setTargetAtTime(.04,t,.004)
        chirp.g.gain.setTargetAtTime(0,t+.018,.018)
      }
      const flutter=Math.sin(wobble*3.1)
      pads.g.gain.setTargetAtTime(m.pads*(.83+.17*flutter),t,.014)
      pads.f.frequency.setTargetAtTime(m.padBand*(1+.006*flutter),t,.018)
      rubber.g.gain.setTargetAtTime(m.squeal*1.12,t,.019)
      rubber.f.frequency.setTargetAtTime(m.squealBand*(.53+.014*flutter),t,.024)
      squeal.g.gain.setTargetAtTime(m.squeal,t,.022)
      squeal.f.frequency.setTargetAtTime(m.squealBand*(1+.04*Math.sin(wobble)),t,.03)
    }
  }
}

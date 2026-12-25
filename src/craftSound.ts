import type {CraftKind} from './craft.ts'

// Synthesised engines of the player's boat and helicopter and of the closest
// passing boat. Everything runs from one looped noise buffer and plain
// oscillators in the engine's audio context, so the engine switch mutes it.
type Voice={kind:CraftKind|'vessel';power:number;pace:number;gain:number;pan:number}
const rest:Voice={kind:'boat',power:0,pace:0,gain:0,pan:0}

// Target pitch in hertz and layer levels. Kept apart from WebAudio for tests.
export function craftMix({kind,power,pace,gain}:Voice){
  if(kind==='heli')return {tone:62+power*20,whine:480+power*1450,beat:12.3*power,
    toneGain:.05*power*gain,whineGain:.012*power**2*gain,chop:.34*power*(.85+.15*pace)*gain,wash:.05*power*gain}
  // Wind over the feathers and a soft push of air on every down stroke.
  if(kind==='stork')return {tone:40,whine:0,beat:0,toneGain:0,whineGain:0,chop:0,wash:(.11*pace**1.6+.07*power)*gain}
  const slow=kind==='vessel'
  return {tone:(slow?27:44)+(slow?14:92)*power,whine:0,beat:0,
    toneGain:(slow?.1:.055+.05*power)*gain,whineGain:0,chop:0,wash:.17*pace*gain}
}

export function craftSound(audio:AudioContext){
  const noise=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  function voice(){
    const out=audio.createStereoPanner(),level=()=>{const g=audio.createGain();g.gain.value=0;return g}
    const tone=audio.createOscillator(),whine=audio.createOscillator(),beat=audio.createOscillator()
    tone.type='sawtooth';whine.type='triangle'
    const body=audio.createBiquadFilter();body.type='lowpass';body.frequency.value=330
    const toneGain=level(),whineGain=level(),chop=level(),wash=level(),slap=audio.createGain(),depth=audio.createGain()
    const source=audio.createBufferSource();source.buffer=noise;source.loop=true
    const low=audio.createBiquadFilter(),band=audio.createBiquadFilter()
    low.type='lowpass';low.frequency.value=210;band.type='bandpass';band.frequency.value=950;band.Q.value=.5
    // The blades gate low noise three times a turn.
    slap.gain.value=.35;depth.gain.value=.65
    beat.connect(depth);depth.connect(slap.gain)
    tone.connect(body);body.connect(toneGain);toneGain.connect(out)
    whine.connect(whineGain);whineGain.connect(out)
    source.connect(low);low.connect(slap);slap.connect(chop);chop.connect(out)
    source.connect(band);band.connect(wash);wash.connect(out)
    out.connect(audio.destination)
    for(const n of [tone,whine,beat,source])n.start()
    return (v:Voice)=>{
      const m=craftMix(v),t=audio.currentTime,set=(p:AudioParam,x:number,ease=.12)=>p.setTargetAtTime(x,t,ease)
      set(tone.frequency,m.tone);set(whine.frequency,m.whine||1);set(beat.frequency,m.beat)
      set(toneGain.gain,m.toneGain);set(whineGain.gain,m.whineGain);set(chop.gain,m.chop);set(wash.gain,m.wash)
      set(out.pan,v.pan)
    }
  }
  const own=voice(),passing=voice()
  // Storks have no voice: they clap the bill, faster and then slower again.
  function clatter(){
    const out=audio.createGain(),band=audio.createBiquadFilter(),t=audio.currentTime+.18
    band.type='bandpass';band.frequency.value=1500;band.Q.value=2.2
    out.gain.value=0
    const source=audio.createBufferSource();source.buffer=noise;source.loop=true
    source.connect(band);band.connect(out);out.connect(audio.destination)
    for(let i=0,at=t;at<t+1.45;i++){
      const loud=.5*Math.min(1,.35+i*.08)*Math.min(1,(t+1.6-at)*2.5)
      out.gain.setValueAtTime(loud*(i%2?.75:1),at)
      out.gain.exponentialRampToValueAtTime(.0008,at+.034)
      at+=.052+.03*Math.abs(at-t-.7)
    }
    source.start(t);source.stop(t+1.7)
    source.onended=()=>out.disconnect()
  }
  let quiet=true
  return {
    clatter,
    frame(mine:Voice|undefined,other:Voice|undefined,audible:boolean){
      if(!audible||!mine&&!other){
        if(quiet)return
        quiet=true
      }else quiet=false
      own(audible&&mine||rest);passing(audible&&other||rest)
    }
  }
}

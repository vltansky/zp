import {sound} from '../radio.ts'

// Knocks of things thrown and kicked. Shaped noise and a sliding tone,
// synthesized like clink.ts.
let noise:AudioBuffer|undefined
export type Knock='snow'|'metal'|'throw'|'kick'|'bounce'|'rim'|'net'|'wood'|'rug'|'checkpoint'|'pop'|'splat'
const kinds:Record<Knock,{band:number;q:number;time:number;level:number;tone?:[number,number,number]}>={
  snow:{band:900,q:.6,time:.13,level:.3},
  metal:{band:1400,q:1.3,time:.16,level:.22,tone:[210,120,.2]},
  throw:{band:1500,q:.8,time:.16,level:.05},
  kick:{band:420,q:.8,time:.09,level:.3,tone:[140,62,.3]},
  bounce:{band:700,q:.9,time:.06,level:.09,tone:[165,88,.22]},
  rim:{band:2300,q:4,time:.3,level:.1,tone:[610,590,.09]},
  net:{band:3100,q:.7,time:.28,level:.09},
  wood:{band:1900,q:2,time:.05,level:.3,tone:[760,520,.08]},
  checkpoint:{band:2600,q:2,time:.22,level:.02,tone:[880,1320,.16]},
  // Air out of a barrel, and a ball of paint that breaks.
  pop:{band:1250,q:.9,time:.06,level:.17,tone:[300,120,.13]},
  splat:{band:620,q:.8,time:.1,level:.16,tone:[190,90,.06]},
  rug:{band:330,q:.7,time:.17,level:.6,tone:[92,48,.3]}
}
export function knock(kind:Knock,audio:AudioContext|undefined,distance=0,power=1){
  if(!audio||sound.muted||audio.state!=='running'||distance>70)return
  if(noise?.sampleRate!==audio.sampleRate){
    noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  const {band,q,time,level,tone}=kinds[kind],t=audio.currentTime
  const out=audio.createGain(),source=audio.createBufferSource(),filter=audio.createBiquadFilter(),shape=audio.createGain()
  out.gain.value=Math.min(1,power)/(1+distance*.14)
  source.buffer=noise;filter.type='bandpass';filter.frequency.value=band;filter.Q.value=q
  shape.gain.setValueAtTime(level,t);shape.gain.exponentialRampToValueAtTime(1e-4,t+time)
  source.connect(filter).connect(shape).connect(out).connect(audio.destination)
  source.start(t,Math.random()*.5,time+.02)
  source.onended=()=>out.disconnect()
  if(!tone)return
  const pitch=audio.createOscillator(),fade=audio.createGain()
  pitch.frequency.setValueAtTime(tone[0],t);pitch.frequency.exponentialRampToValueAtTime(tone[1],t+time)
  fade.gain.setValueAtTime(tone[2],t);fade.gain.exponentialRampToValueAtTime(1e-4,t+time)
  pitch.connect(fade).connect(out);pitch.start(t);pitch.stop(t+time)
}

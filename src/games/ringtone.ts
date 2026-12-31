import {sound} from '../radio.ts'

// Our own two-note ring, synthesized like pastimes/thud.ts. Far away it is
// quiet and dull, and it comes from the side where the phone lies.
export function ring(audio:AudioContext|undefined,distance:number,pan:number){
  if(!audio||sound.muted||audio.state!=='running')return
  const out=audio.createGain(),dull=audio.createBiquadFilter(),t=audio.currentTime+.01
  out.gain.value=.13/(1+distance*.045)
  dull.type='lowpass';dull.frequency.value=Math.max(1500,5200-distance*42)
  let tail:AudioNode=dull.connect(out)
  if(typeof audio.createStereoPanner==='function'){
    const side=audio.createStereoPanner()
    side.pan.value=Math.max(-.85,Math.min(.85,pan))
    tail=out.connect(side)
  }
  tail.connect(audio.destination)
  const tone=audio.createOscillator(),shape=audio.createGain()
  tone.type='triangle'
  shape.gain.setValueAtTime(0,t)
  // Two short trills of six notes.
  let end=t
  for(const start of [0,.52])for(let i=0;i<6;i++){
    const at=t+start+i*.066
    tone.frequency.setValueAtTime(i%2?1318:1046,at)
    shape.gain.setValueAtTime(1,at);shape.gain.setValueAtTime(.35,at+.05)
    shape.gain.linearRampToValueAtTime(0,at+.064)
    end=at+.07
  }
  tone.connect(shape).connect(dull)
  tone.start(t);tone.stop(end)
  tone.onended=()=>tail.disconnect()
}

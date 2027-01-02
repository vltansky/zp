import {sound} from '../radio.ts'

// The stands during a played match: one loop of shaped noise that swells with
// the game, and a whistle. Synthesised, like the knocks of pastimes/thud.ts.
export function crowdSound(get:()=>AudioContext|undefined){
  let built:{audio:AudioContext,source:AudioBufferSourceNode,level:GainNode,tone:BiquadFilterNode}|undefined
  function build(audio:AudioContext){
    const seconds=4,rate=audio.sampleRate,buffer=audio.createBuffer(2,rate*seconds,rate)
    for(let c=0;c<2;c++){
      const d=buffer.getChannelData(c)
      // Voices come and go: slow waves over the noise, whole turns so the loop has no seam.
      for(let i=0;i<d.length;i++){
        const t=i/d.length*Math.PI*2
        d[i]=(Math.random()*2-1)*(.62+.2*Math.sin(t*3+c)+.18*Math.sin(t*7+c*2))
      }
    }
    const source=audio.createBufferSource(),tone=audio.createBiquadFilter(),body=audio.createBiquadFilter(),level=audio.createGain()
    source.buffer=buffer;source.loop=true
    tone.type='lowpass';tone.frequency.value=700
    body.type='bandpass';body.frequency.value=520;body.Q.value=.5
    level.gain.value=0
    source.connect(body).connect(tone).connect(level).connect(audio.destination)
    source.start()
    return built={audio,source,level,tone}
  }
  return {
    /** From 0, a murmur, to 1, a goal. */
    swell(power:number,paused:boolean){
      const audio=get()
      if(!audio||audio.state!=='running')return
      const b=built??build(audio),t=audio.currentTime
      b.level.gain.setTargetAtTime(sound.muted||paused?0:.035+.2*power,t,power>.6?.12:.5)
      b.tone.frequency.setTargetAtTime(650+1700*power,t,.3)
    },
    whistle(times:number){
      const audio=get()
      if(!audio||audio.state!=='running'||sound.muted)return
      for(let i=0;i<times;i++){
        const t=audio.currentTime+i*.42,long=i===times-1?.5:.22
        const o=audio.createOscillator(),pea=audio.createOscillator(),depth=audio.createGain(),g=audio.createGain()
        o.type='square';o.frequency.value=2350;pea.frequency.value=34;depth.gain.value=170
        pea.connect(depth).connect(o.frequency)
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.045,t+.02);g.gain.setValueAtTime(.045,t+long-.05);g.gain.linearRampToValueAtTime(0,t+long)
        o.connect(g).connect(audio.destination)
        o.start(t);pea.start(t);o.stop(t+long);pea.stop(t+long)
        o.onended=()=>g.disconnect()
      }
    },
    dispose(){built?.source.stop();built?.level.disconnect();built=undefined}
  }
}

import type {SmokeCue} from './smoking.ts'

// Flint, breath in and breath out. Shaped noise, synthesized like clink.ts.
let noise:AudioBuffer|undefined
export function smokeSound(cue:SmokeCue,audio?:AudioContext,muted=false){
  if(!audio||muted||audio.state!=='running'||cue==='flick')return
  if(noise?.sampleRate!==audio.sampleRate){
    noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  const now=audio.currentTime
  const burst=(at:number,time:number,frequency:number,q:number,level:number,attack:number)=>{
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
    source.buffer=noise!;source.loop=true
    filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=q
    gain.gain.setValueAtTime(1e-4,now+at)
    gain.gain.linearRampToValueAtTime(level,now+at+attack)
    gain.gain.exponentialRampToValueAtTime(1e-4,now+at+time)
    source.connect(filter).connect(gain).connect(audio.destination)
    source.start(now+at,Math.random()*.5)
    source.stop(now+at+time+.02)
  }
  if(cue==='flint'){
    burst(0,.07,4200,1.2,.16,.004)
    burst(.05,.5,900,.6,.035,.03)
  }else if(cue==='inhale'){
    burst(0,.85,2300,.8,.022,.35)
    // Paper and tobacco crackle under the draught.
    for(let i=0;i<7;i++)burst(.12+Math.random()*.6,.018,5200,3,.03,.002)
  }else burst(0,1,1050,.7,.045,.18)
}

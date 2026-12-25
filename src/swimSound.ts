import type {Player} from './motion.ts'

// Water sounds of the swimmer from one short noise buffer: a plunge, the
// arms of each stroke and steps in the shallows.
export function swimSound(audio:AudioContext){
  const noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate),data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  let swim:Player['swim'],pulls=0,walked=0
  function burst(gain:number,length:number,high:number,low:number){
    const t=audio.currentTime,source=audio.createBufferSource(),band=audio.createBiquadFilter(),out=audio.createGain()
    source.buffer=noise;band.type='bandpass';band.Q.value=.7
    band.frequency.setValueAtTime(high,t);band.frequency.exponentialRampToValueAtTime(low,t+length)
    out.gain.setValueAtTime(.0001,t);out.gain.exponentialRampToValueAtTime(gain,t+length*.16)
    out.gain.exponentialRampToValueAtTime(.0001,t+length)
    source.connect(band);band.connect(out);out.connect(audio.destination)
    source.start(t,Math.random()*.4,length);source.onended=()=>out.disconnect()
  }
  return (p:Player,metres:number,audible:boolean)=>{
    const s=p.swim
    if(s!==swim){
      swim=s;pulls=s?.stroke.pulls??0;walked=0
      if(s&&audible&&s.splash>1)burst(Math.min(.5,.1+s.splash*.035),.5+Math.min(.7,s.splash*.05),1500,260)
    }
    if(!s||!audible)return
    if(s.stroke.pulls!==pulls){
      pulls=s.stroke.pulls
      burst((s.stroke.fast>.5?.085:.045)*(.8+.4*Math.random()),s.stroke.fast>.5?.34:.6,1250,420)
    }else if(!s.floating){
      walked+=metres
      if(walked>.68){walked=0;burst(.06*(.7+.6*Math.random()),.26,1700,500)}
    }
  }
}

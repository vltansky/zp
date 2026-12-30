import {random} from '../geography.ts'
import {sound} from '../radio.ts'

let recording:AudioBuffer|undefined
function distantShell(audio:AudioContext){
  const sampleRate=audio.sampleRate,pcm=audio.createBuffer(1,Math.floor(sampleRate*2.6),sampleRate)
  const samples=pcm.getChannelData(0),rnd=random(47811)
  let bass=0,air=0
  for(let i=0;i<samples.length;i++){
    const t=i/sampleRate,n=2*rnd()-1
    bass+=(n-bass)*.019
    air+=(n-air)*.13
    const boom=(bass*1.9+.27*Math.sin(2*Math.PI*(69*t-11*t*t)))*Math.exp(-10*t)
    const pressure=air*.76*Math.exp(-15*t)
    const reflection=(bass*1.3+air*.22)*(t>.16?.47*Math.exp(-4.3*(t-.16)):0)
    samples[i]=(boom+pressure+reflection)*Math.min(1,t*900)*Math.max(0,1-t/2.6)
  }
  for(let j=0;j<28;j++){
    const start=Math.floor((.12+1.5*rnd())*sampleRate),gain=(.07+rnd()*.21)*(1-start/samples.length)
    const decay=.0012+.004*rnd(),length=Math.floor(6*decay*sampleRate)
    for(let i=0;i<length&&start+i<samples.length;i++)
      samples[start+i]+=(rnd()*2-1)*gain*Math.exp(-i/(decay*sampleRate))
  }
  return pcm
}

export function fireworkSound(audio:AudioContext|undefined,cue:number,level=1){
  if(!audio||audio.state!=='running'||sound.muted||level<=.01)return
  if(recording?.sampleRate!==audio.sampleRate)recording=distantShell(audio)
  const source=audio.createBufferSource(),gain=audio.createGain(),pan=audio.createStereoPanner()
  source.buffer=recording
  source.playbackRate.value=.80+(cue*7%13)*.033
  pan.pan.value=Math.sin(cue*2.4)*.44
  gain.gain.value=(.43+(cue*5%7)*.019)*level
  source.connect(gain).connect(pan).connect(audio.destination)
  source.start()
  source.onended=()=>{source.disconnect();gain.disconnect();pan.disconnect()}
}

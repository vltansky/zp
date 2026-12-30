import type {Voice} from './doorTalk.ts'

// The sounds of doors, synthesized like clink.ts, no assets. Every function
// returns at once when the sound is off.
type Audio=AudioContext|undefined
const ready=(audio:Audio,muted:boolean):audio is AudioContext=>!!audio&&!muted&&audio.state==='running'
function tone(audio:AudioContext,out:AudioNode,type:OscillatorType,f:number,at:number,length:number,level:number,to=f){
  const osc=audio.createOscillator(),gain=audio.createGain()
  osc.type=type
  osc.frequency.setValueAtTime(f,at)
  osc.frequency.exponentialRampToValueAtTime(to,at+length)
  gain.gain.setValueAtTime(1e-4,at)
  gain.gain.exponentialRampToValueAtTime(level,at+Math.min(.012,length/3))
  gain.gain.setValueAtTime(level,at+length*.6)
  gain.gain.exponentialRampToValueAtTime(1e-4,at+length)
  osc.connect(gain).connect(out)
  osc.start(at);osc.stop(at+length+.02)
}
// Two calls of a digital buzzer.
export function buzz(audio:Audio,muted:boolean){
  if(!ready(audio,muted))return
  for(const start of [0,1.05])for(let i=0;i<2;i++)
    tone(audio,audio.destination,'square',i?1180:940,audio.currentTime+start+i*.2,.19,.022)
}
export function rap(audio:Audio,muted:boolean){
  if(!ready(audio,muted))return
  for(const at of [0,.17,.36])tone(audio,audio.destination,'triangle',190,audio.currentTime+at,.075,.24,70)
}
export function rattle(audio:Audio,muted:boolean){
  if(!ready(audio,muted))return
  for(const at of [0,.09,.21]){
    tone(audio,audio.destination,'square',410,audio.currentTime+at,.028,.03,150)
    tone(audio,audio.destination,'triangle',120,audio.currentTime+at,.06,.13,60)
  }
}
export function bark(audio:Audio,muted:boolean){
  if(!ready(audio,muted))return
  const low=audio.createBiquadFilter()
  low.type='lowpass';low.frequency.value=900
  low.connect(audio.destination)
  for(const at of [.55,.8,1.35])tone(audio,low,'sawtooth',330,audio.currentTime+at,.13,.13,170)
}
// The electric lock lets go, then the hinge.
export function unlock(audio:Audio,muted:boolean){
  if(!ready(audio,muted))return
  tone(audio,audio.destination,'square',118,audio.currentTime,.7,.035)
  tone(audio,audio.destination,'triangle',160,audio.currentTime+.72,.07,.2,70)
  tone(audio,audio.destination,'sawtooth',420,audio.currentTime+.85,.4,.006,610)
}
export function purr(audio:Audio,muted:boolean){
  if(!ready(audio,muted))return
  for(let i=0;i<34;i++)tone(audio,audio.destination,'triangle',i%17<9?52:46,audio.currentTime+i*.045,.032,.16)
}
// Wordless speech through a cheap speaker: a gliding tone per syllable in two
// vowel bands. The words themselves are on the screen.
export function murmur(audio:Audio,muted:boolean,{pitch,pace}:Voice,text:string){
  if(!pitch||!ready(audio,muted))return 0
  const count=Math.min(18,Math.max(2,(text.match(/[аеєиіїоуюяaeiouy]/gi)??[]).length)),step=.155/pace
  const bands=[700,1550].map(f=>{
    const band=audio.createBiquadFilter()
    band.type='bandpass';band.frequency.value=f;band.Q.value=2.2
    band.connect(audio.destination)
    return band
  })
  for(let i=0;i<count;i++){
    const f=pitch*(1+.16*Math.sin(i*2.3)-.012*i),at=audio.currentTime+i*step
    bands[i%3===1?1:0].frequency.setValueAtTime(i%2?620:860,at)
    for(const band of bands)tone(audio,band,'sawtooth',f,at,step*.82,.12,f*(i===count-1?.8:1.06))
  }
  return count*step
}

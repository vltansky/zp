import {clamp} from './geography.ts'
import type {Impact} from './impact.ts'

// Synthesized, with no recording behind it: a low thud from the shell, then
// loose trim that rattles out. A tram or bus answers lower, a bin or a sign
// rings higher and lighter.
const bodies:Record<Impact['kind'],readonly [thud:number,panel:number,weight:number,rattles:number]>={
  wall:[68,860,1,3],car:[88,1350,.92,4],bus:[56,720,1,4],tram:[50,640,1,4],prop:[128,2150,.55,2]
}
export function crashMix({strength,kind}:Pick<Impact,'strength'|'kind'>,random=Math.random){
  const [thud,panel,weight,rattles]=bodies[kind]
  const force=weight*Math.sqrt(clamp(strength/20,0,1)),vary=.93+random()*.14
  return {
    thud:.34*force,crunch:.3*force,hz:thud*vary,length:.12+.14*force,
    panel:.13*force,panelHz:panel*vary,
    // Seconds after the hit, each quieter than the one before.
    rattles:Array.from({length:rattles},(_,i)=>({after:.05+i*(.055+random()*.03),level:.13*force*.58**i}))
  }
}

type Band={f:BiquadFilterNode;g:GainNode}
export function crashSound(audio:AudioContext,out:AudioNode,crunch:Band,panel:Band){
  return (hit:Impact)=>{
    const m=crashMix(hit),t=audio.currentTime
    const body=audio.createOscillator(),swell=audio.createGain()
    body.frequency.setValueAtTime(m.hz*1.7,t)
    body.frequency.exponentialRampToValueAtTime(m.hz*.62,t+m.length)
    swell.gain.setValueAtTime(0,t)
    swell.gain.linearRampToValueAtTime(m.thud,t+.004)
    swell.gain.setTargetAtTime(0,t+.012,m.length*.38)
    body.connect(swell).connect(out)
    body.onended=()=>swell.disconnect()
    body.start(t);body.stop(t+m.length*3)
    crunch.f.frequency.setValueAtTime(m.hz*3.4,t)
    crunch.g.gain.cancelScheduledValues(t)
    crunch.g.gain.setTargetAtTime(m.crunch,t,.0015)
    crunch.g.gain.setTargetAtTime(0,t+.012,m.length*.3)
    panel.f.frequency.setValueAtTime(m.panelHz,t)
    panel.g.gain.cancelScheduledValues(t)
    panel.g.gain.setTargetAtTime(m.panel,t,.001)
    panel.g.gain.setTargetAtTime(0,t+.007,.012)
    for(const {after,level} of m.rattles){
      panel.g.gain.setTargetAtTime(level,t+after,.001)
      panel.g.gain.setTargetAtTime(0,t+after+.006,.014)
    }
  }
}

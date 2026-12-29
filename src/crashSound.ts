import hits from '../assets/body-hits.json' with {type:'json'}
import {clamp} from './geography.ts'
import type {Impact} from './impact.ts'
import {recordingRate,samples} from './recordings.ts'

// Three takes of a real body panel, shared by taps, bumps and hard stops.
// Keep the last take across intensity changes so a rebound sounds different.
export function crashMixer(random=Math.random){
  let last=-1
  return ({strength,kind,metal}:Impact)=>{
    const force=clamp(strength/20,0,1)
    const take=last<0?Math.floor(random()*hits.length):(last+1+Math.floor(random()*(hits.length-1)))%hits.length
    last=take
    const heavy=kind==='bus'||kind==='tram',prop=kind==='prop'
    return {
      take,
      level:.22*force**.8*(prop?.55:kind==='car'?.92:1),
      rate:heavy?.91:prop?metal?1.12:1.06:1,
      cutoff:strength<7?1250:strength<15?1800:2350,
      duration:strength<7?.16:strength<15?.23:.31
    }
  }
}

export function crashSound(audio:AudioContext,out:AudioNode){
  const mix=crashMixer()
  const clips=hits.map(pcm=>{
    const data=samples(pcm),clip=audio.createBuffer(1,data.length,recordingRate)
    clip.getChannelData(0).set(data)
    return clip
  })
  return (hit:Impact)=>{
    const {take,level,rate,cutoff,duration}=mix(hit),t=audio.currentTime
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
    source.buffer=clips[take]
    source.playbackRate.value=rate
    filter.type='lowpass'
    filter.frequency.value=cutoff
    filter.Q.value=-3
    gain.gain.setValueAtTime(level,t)
    gain.gain.setValueAtTime(level,t+duration-.075)
    gain.gain.linearRampToValueAtTime(0,t+duration)
    source.connect(filter).connect(gain).connect(out)
    source.onended=()=>gain.disconnect()
    source.start(t)
    source.stop(t+duration)
  }
}

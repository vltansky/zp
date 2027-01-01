import {tr} from './i18n.ts'
import {telemetry} from './telemetry.ts'

// How loud the radio is on top of where it is heard from: the player's own
// volume and the dip while someone nearby is talking.
const key='zp-radio-volume'
const dip=.25
// Packets of one sentence arrive with pauses. Without the hold the music would
// pump up between words.
const hold=1200

// 1 is the loudness the radio always had. Squared, because ears are not linear.
export const volumeGain=(percent:number)=>(Math.min(100,Math.max(0,percent))/100)**2

// Falls within a syllable, returns over about a second. Times in milliseconds.
export function voiceDip(){
  let level=1,last=0,heard=-Infinity
  return (talking:boolean,now:number)=>{
    if(talking)heard=now
    const to=now-heard<hold?dip:1,dt=Math.max(0,now-last)
    last=now
    level+=(to-level)*(1-Math.exp(-dt/(to<level?90:500)))
    if(Math.abs(to-level)<.01)level=to
    return level
  }
}

// iPhone and iPad ignore the volume of a media element and always report 1.
// A live stream cannot pass through WebAudio either: most stations send no CORS header.
const fixedVolume=()=>{
  const probe=document.createElement('audio')
  probe.volume=.5
  return probe.volume!==.5
}

export function radioLevel(automated:boolean){
  // Small QA pages mount the radio without the settings panel.
  const input=document.querySelector<HTMLInputElement>('#radioVolume')
  const fixed=fixedVolume(),dipping=voiceDip()
  let percent=100
  if(!automated)try{
    const kept=localStorage.getItem(key)
    if(kept!==null&&Number.isFinite(+kept))percent=Math.min(100,Math.max(0,+kept))
  }catch{/* Storage may be unavailable. */}
  if(input){
    input.valueAsNumber=percent
    input.oninput=()=>{percent=input.valueAsNumber}
    input.onchange=()=>{
      percent=input.valueAsNumber
      telemetry?.used('radio-volume',String(Math.ceil(percent/25)*25))
      if(!automated)try{localStorage.setItem(key,String(percent))}catch{/* Keep the choice for this tab. */}
    }
    if(fixed){
      const note=document.createElement('small')
      note.textContent=tr('Гучність прямого ефіру на цьому пристрої змінюють його кнопки.')
      input.closest('label')!.after(note)
    }
  }
  let level=1,talked=false
  return {
    enable(on:boolean){if(input)input.disabled=!on},
    // `own` scales the game's stations, `live` the streams. Where a stream has no
    // volume of its own, it goes silent for the talk instead of drowning it.
    frame(talking:boolean,now=performance.now()){
      const user=volumeGain(percent),dipped=dipping(talking,now)
      if(talking&&!talked&&user){talked=true;telemetry?.used('radio-dip')}
      level=user*dipped
      return {own:level,live:fixed&&dipped<.6?0:level}
    }
  }
}

import {audioGestures} from './audioGestures.ts'
import {clusters} from './canopyClusters.ts'
import type {Controls} from './control.ts'
import {tr} from './i18n.ts'
import type {Player} from './motion.ts'
import {telemetry} from './telemetry.ts'
const el=(id:string)=>document.getElementById(id) as HTMLInputElement
// The city and engine switches in the menu, and the first gesture that starts both.
export function soundSwitches(ui:Controls,world:Player['world']){
  const city=el('citySound')
  // Each start gets a token. A start that resolves after the player
  // switched off again, or after a newer start, closes its own context.
  let starting=0
  const start=async()=>{
    const token=++starting
    // Create and resume the AudioContext synchronously inside the gesture
    // before importing the audio chunk, so WebKit keeps user activation.
    let audio:AudioContext|undefined
    try{
      audio=new AudioContext()
      audio.resume().catch(()=>{})
      const {citySound}=await import('./citySound.ts')
      if(token!==starting||!city.checked){void audio.close();return}
      const ambience=await citySound(world,clusters,audio)
      audio=undefined
      if(token!==starting||!city.checked){ambience.close();return}
      ui.ambience=ambience
      await ambience.audio.resume()
    }catch(error){
      void audio?.close()
      console.error('city sound',error)
      telemetry?.fault('sound',error)
      if(token!==starting)return
      city.checked=false
      ui.ambience?.close()
      ui.ambience=undefined
      ui.toast(tr('Звуки міста недоступні'))
    }
  }
  city.onchange=()=>{
    gesture.abort()
    ui.ambience?.close()
    ui.ambience=undefined
    if(!city.checked)telemetry?.used('off','city-sound')
    starting++
    if(city.checked)void start()
  }
  // City sound is on by default. Browsers only let audio start from a
  // user gesture, so the first release or key press anywhere starts it
  // once; start() creates and resumes the context before its first await.
  const gesture=new AbortController()
  const engineBox=el('sound')
  // The engine is on by default too and starts from the same first gesture.
  let engineLoading=false
  const engine=()=>{
    if(!ui.audio){
      try{ui.audio=new AudioContext()}
      catch{engineBox.checked=false;return}// No WebAudio: a silent car, not a broken frame.
      if(!engineLoading){
        engineLoading=true
        const audio=ui.audio
        void import('./engineSound.ts').then(({engineSound})=>{
          if(ui.audio===audio)ui.engine=engineSound(audio,world)
        }).catch(error=>{console.error('engine sound',error);telemetry?.fault('sound',error);engineLoading=false})
      }
    }
    if(engineBox.checked)void ui.audio.resume();else void ui.audio.suspend()
  }
  const first=()=>{gesture.abort();if(city.checked&&!ui.ambience)void start();if(engineBox.checked)engine()}
  for(const type of audioGestures)window.addEventListener(type,first,{capture:true,signal:gesture.signal})
  engineBox.onchange=()=>{engine();if(!engineBox.checked)telemetry?.used('off','engine-sound')}
}

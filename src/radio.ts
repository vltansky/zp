import themeUrl from '../assets/khorta-menu.mp3'
import {MENU_THEME_FADE_IN,MENU_THEME_FADE_OUT,MENU_THEME_VOLUME,fadeLevel,menuThemeCue} from './menuTheme.ts'

const stations=[
  ['Хіт FM · Українські хіти','https://online.hitfm.ua/HitFM_Ukr'],
  ['KISS FM · Українська музика','https://online.kissfm.ua/KissFM_Ukr'],
  ['Radio ROKS','https://online.radioroks.ua/RadioROKS']
] as const

// The same mute state follows the player between the modal and the city.
export const sound={muted:false}
// Read before the title starts, even when the settings panel has not loaded yet.
let musicOn=true
try{musicOn=localStorage.getItem('zp-music')!=='0'}catch{/* Storage may be unavailable. */}
let intro:HTMLAudioElement|undefined
export function titleMusic(menu:HTMLDialogElement){
  const button=menu.querySelector<HTMLButtonElement>('#theme')!
  const theme=new Audio()
  const show=()=>{
    button.setAttribute('aria-pressed',String(sound.muted))
    button.title=sound.muted?'Увімкнути звук':'Вимкнути звук'
    button.setAttribute('aria-label',button.title)
  }
  const finish=()=>{
    if(intro!==theme)return
    intro=undefined
    button.dispatchEvent(new Event('introend'))
  }
  theme.onended=theme.onerror=finish
  theme.volume=0
  theme.muted=sound.muted||!musicOn
  // One ramp at a time: a fade-in starts on first sound, a fade-out on leaving the menu.
  let ramp=0
  const fade=(to:number,seconds:number,done?:()=>void)=>{
    cancelAnimationFrame(ramp)
    const from=theme.volume,start=performance.now()
    const step=()=>{
      theme.volume=fadeLevel(from,to,seconds,(performance.now()-start)/1000)
      if(theme.volume===to)done?.()
      else ramp=requestAnimationFrame(step)
    }
    step()
  }
  // Autoplay permission and the player's mute preference are independent.
  const play=()=>{
    if(intro!==theme||!theme.paused||!menu.open)return
    void theme.play().then(()=>{if(intro===theme&&menu.open)fade(MENU_THEME_VOLUME,MENU_THEME_FADE_IN)},error=>{
      if(!theme.paused||error.name==='AbortError')return
      if(error.name!=='NotAllowedError')finish()
    })
  }
  // Leaving the title menu ends the theme so the city's own sound takes over.
  const stop=()=>{
    if(intro!==theme)return
    if(theme.paused)return finish()
    fade(0,MENU_THEME_FADE_OUT,()=>{
      theme.pause()
      finish()
    })
  }
  const cue=menuThemeCue()
  const sync=()=>{
    show()
    const start=cue(menu.open)
    theme.loop=start
    if(menu.open){
      menu.append(button)
      button.hidden=false
      if(start&&!intro){
        intro=theme
        theme.src=themeUrl
      }
      play()
    }else{
      document.getElementById('soundSlot')?.append(button)
      stop()
    }
  }
  button.onclick=()=>{
    sound.muted=!sound.muted
    theme.muted=sound.muted||!musicOn
    play()
    show()
    button.dispatchEvent(new Event('soundchange'))
  }
  menu.addEventListener('pointerdown',play)
  menu.addEventListener('pointerup',play)
  menu.addEventListener('keydown',play)
  new MutationObserver(sync).observe(menu,{attributes:true,attributeFilter:['open']})
  sync()
}

export function radio(menu:HTMLDialogElement,notify:(message:string)=>void){
  const button=document.getElementById('theme')!
  if(!menu.open)document.getElementById('soundSlot')!.append(button)
  button.hidden=false
  button.addEventListener('soundchange',()=>{if(stream)stream.muted=sound.muted})
  const select=document.querySelector<HTMLSelectElement>('#station')!
  const music=document.querySelector<HTMLInputElement>('#musicSound')!
  const toggle=document.querySelector<HTMLButtonElement>('#music')!
  const status=document.getElementById('radioStatus')!
  for(const [name] of stations)select.add(new Option(name))
  // Automated camera runs must remain deterministic and network-free.
  let enabled=!new URLSearchParams(location.search).has('qa')
  let stream:HTMLAudioElement|undefined,timer=0
  const stop=()=>{
    clearTimeout(timer)
    if(!stream)return
    stream.onerror=stream.onended=stream.onplaying=stream.onwaiting=null
    stream.pause()
    stream.removeAttribute('src')
    stream.load()
    stream=undefined
  }
  const tune=(attempt=0)=>{
    stop()
    select.disabled=toggle.disabled=!musicOn
    if(!musicOn){status.textContent='Музику вимкнено в налаштуваннях';return}
    status.textContent=enabled?'Вимкнути радіо':'Увімкнути радіо'
    if(!enabled||menu.open||intro)return
    if(!navigator.onLine){status.textContent='Немає мережі · Вимкнути радіо';return}
    const audio=stream=new Audio(stations[select.selectedIndex][1])
    audio.muted=sound.muted
    audio.volume=.35
    const failed=()=>{
      // Ignore late failures from a station the player already left.
      if(stream!==audio)return
      if(attempt+1<stations.length){
        select.selectedIndex=(select.selectedIndex+1)%stations.length
        tune(attempt+1)
      }else{
        stop()
        enabled=false
        status.textContent='Спробувати знову'
        notify('Радіо недоступне')
      }
    }
    audio.onerror=audio.onended=failed
    audio.onwaiting=()=>{clearTimeout(timer);timer=window.setTimeout(failed,12000)}
    audio.onplaying=()=>{
      clearTimeout(timer)
      notify(select.value)
    }
    timer=window.setTimeout(failed,12000)
    void audio.play().catch(error=>{
      if(stream!==audio)return
      if(error.name!=='NotAllowedError'){failed();return}
      stop()
      enabled=false
      status.textContent='Увімкнути радіо'
      window.addEventListener('pointerup',retry,{once:true})
      window.addEventListener('keydown',retry,{once:true})
    })
  }
  const retry=(event:Event)=>{
    window.removeEventListener('pointerup',retry)
    window.removeEventListener('keydown',retry)
    if(!musicOn||event.target===toggle||(event as KeyboardEvent).code==='KeyR')return
    if(!stream&&!menu.open){enabled=true;tune()}
  }
  music.checked=musicOn
  music.onchange=()=>{
    musicOn=music.checked
    try{localStorage.setItem('zp-music',musicOn?'1':'0')}catch{/* Keep the choice for this tab. */}
    if(intro)intro.muted=sound.muted||!musicOn
    tune()
  }
  button.addEventListener('introend',()=>tune())
  select.onchange=()=>{enabled=true;tune()}
  window.addEventListener('online',()=>tune())
  window.addEventListener('offline',()=>tune())
  // Map arrival and resume close the same dialog as the play button.
  new MutationObserver(()=>tune()).observe(menu,{attributes:true,attributeFilter:['open']})
  tune()
  return ()=>{
    if(!musicOn){notify(status.textContent!);return}
    enabled=!enabled
    tune()
    if(!enabled)notify('Радіо вимкнено')
  }
}

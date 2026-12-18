import themeUrl from '../assets/khorta-menu.mp3'
import {MENU_THEME_VOLUME,menuThemeCue} from './menuTheme.ts'

const stations=[
  ['Хіт FM · Українські хіти','https://online.hitfm.ua/HitFM_Ukr'],
  ['KISS FM · Українська музика','https://online.kissfm.ua/KissFM_Ukr'],
  ['Radio ROKS','https://online.radioroks.ua/RadioROKS']
] as const

// The same mute state follows the player between the modal and the city.
export const sound={muted:false}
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
  theme.volume=MENU_THEME_VOLUME
  // Autoplay permission and the player's mute preference are independent.
  const play=()=>{
    if(intro!==theme||!theme.paused)return
    void theme.play().catch(error=>{
      if(!theme.paused||error.name==='AbortError')return
      if(error.name!=='NotAllowedError'||!menu.open)finish()
    })
  }
  const cue=menuThemeCue()
  const sync=()=>{
    show()
    const start=cue(menu.open)
    // Closing the menu releases the loop but keeps the current pass alive.
    theme.loop=start
    if(menu.open){
      menu.append(button)
      button.hidden=false
      if(start){
        intro=theme
        theme.src=themeUrl
      }
    }else{
      document.getElementById('soundSlot')?.append(button)
    }
    play()
  }
  button.onclick=()=>{
    sound.muted=!sound.muted
    theme.muted=sound.muted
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
    if(event.target===document.getElementById("music")||(event as KeyboardEvent).code==='KeyB')return
    if(!stream&&!menu.open){enabled=true;tune()}
  }
  button.addEventListener('introend',()=>tune())
  select.onchange=()=>{enabled=true;tune()}
  window.addEventListener('online',()=>tune())
  window.addEventListener('offline',()=>tune())
  // Map arrival and resume close the same dialog as the play button.
  new MutationObserver(()=>tune()).observe(menu,{attributes:true,attributeFilter:['open']})
  tune()
  return ()=>{
    enabled=!enabled
    tune()
    if(!enabled)notify('Радіо вимкнено')
  }
}

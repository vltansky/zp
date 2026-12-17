import themeUrl from '../assets/khorta-menu.mp3'

const stations=[
  ['Хіт FM · Українські хіти','https://online.hitfm.ua/HitFM_Ukr'],
  ['KISS FM · Українська музика','https://online.kissfm.ua/KissFM_Ukr'],
  ['Radio ROKS','https://online.radioroks.ua/RadioROKS']
] as const

// The same mute state follows the player between the modal and the city.
export const sound={muted:false}
export function titleMusic(menu:HTMLDialogElement){
  const button=menu.querySelector<HTMLButtonElement>('#theme')!
  const theme=new Audio()
  theme.loop=true
  theme.autoplay=true
  let blocked=false,fade=0
  const show=()=>{
    const silent=sound.muted||blocked
    button.setAttribute('aria-pressed',String(silent))
    button.title=silent?'Увімкнути звук':'Вимкнути звук'
    button.setAttribute('aria-label',button.title)
  }
  // Native autoplay can still start after the initial play request was rejected.
  theme.onplaying=()=>{blocked=false;show()}
  const play=()=>{
    if(!menu.open||sound.muted)return
    if(!theme.src)theme.src=themeUrl
    theme.volume=.45
    blocked=false
    show()
    void theme.play().catch(error=>{
      if(!menu.open||!theme.paused||error.name==='AbortError')return
      blocked=true
      show()
      if(error.name!=='NotAllowedError')button.title='Музика недоступна'
    })
  }
  const sync=()=>{
    clearInterval(fade)
    blocked=false
    show()
    if(menu.open){
      menu.append(button)
      button.hidden=false
      play()
    }else{
      document.getElementById('tools')?.append(button)
      if(theme.paused)return
      // Let the last note decay while the live stream buffers.
      fade=window.setInterval(()=>{
        theme.volume=Math.max(0,theme.volume-.03)
        if(!theme.volume){clearInterval(fade);theme.pause();theme.currentTime=0}
      },35)
    }
  }
  button.onclick=()=>{
    sound.muted=!(sound.muted||blocked&&theme.paused)
    theme.muted=sound.muted
    if(!sound.muted&&theme.paused)play()
    show()
    button.dispatchEvent(new Event('soundchange'))
  }
  // A browser may reject audible autoplay until the first trusted gesture.
  const unlock=(event:Event)=>{
    if(blocked&&!button.contains(event.target as Node))play()
  }
  menu.addEventListener('pointerdown',unlock)
  menu.addEventListener('pointerup',unlock)
  menu.addEventListener('keydown',unlock)
  new MutationObserver(sync).observe(menu,{attributes:true,attributeFilter:['open']})
  sync()
}

export function radio(menu:HTMLDialogElement,notify:(message:string)=>void){
  const button=document.getElementById('theme')!
  if(!menu.open)document.getElementById('tools')!.append(button)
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
    if(!enabled||menu.open)return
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

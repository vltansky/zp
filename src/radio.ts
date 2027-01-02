import {playing} from './radioNow.ts'
import type * as RadioOwn from './radioOwn.ts'
import {tr} from './i18n.ts'
import themeUrl from '../assets/khorta-menu.mp3'
import type {Player} from './motion.ts'
import {radioLevel} from './radioLevel.ts'
import {telemetry} from './telemetry.ts'
import {MENU_THEME_FADE_IN,MENU_THEME_FADE_OUT,MENU_THEME_VOLUME,fadeLevel,menuThemeCue} from './menuTheme.ts'

// Live broadcasts on the internet. The game's own stations are in radioOwn.ts.
// The first one is the default. Players' saved choices hold the id, so a new
// station takes the next free number wherever it stands, and none is reused.
const stations=[
  ['live-10',tr('Хіт FM · Найбільші хіти'),'https://online.hitfm.ua/HitFM_Best'],
  ['live-0',tr('Хіт FM · Українські хіти'),'https://online.hitfm.ua/HitFM_Ukr'],
  ['live-1',tr('KISS FM · Українська музика'),'https://online.kissfm.ua/KissFM_Ukr'],
  ['live-2','Radio ROKS','https://online.radioroks.ua/RadioROKS'],
  ['live-3',tr('Radio ROKS · Український рок'),'https://online.radioroks.ua/RadioROKS_Ukr'],
  ['live-4',tr('Наше Радіо · Українські пісні'),'https://online.nasheradio.ua/NasheRadio_Ukr'],
  ['live-5',tr('Люкс FM · Українські хіти'),'https://lux.radio.tvstitch.com/ukrayinski-hiti-sd'],
  ['live-6',tr('Radio Relax · Українська музика'),'https://online.radiorelax.ua/RadioRelax_Ukr'],
  ['live-7',tr('Radio Jazz · Український джаз'),'https://online.radiojazz.ua/RadioJazz_Ukr'],
  ['live-8',tr('Радіо Інді.UA'),'https://online.radioplayer.ua/RadioIndieUA'],
  ['live-9',tr('Гуляй Радіо'),'https://online.radioplayer.ua/GuliayRadio'],
  ['live-11','Radio Bayraktar','https://online.radiobayraktar.ua/RadioBayraktar'],
  ['live-12',tr('Мелодія FM'),'https://online.melodiafm.ua/MelodiaFM'],
  ['live-13',tr('NRJ Україна'),'https://cast.mediaonline.net.ua/nrj320'],
  ['live-14','KISS FM · Deep','https://online.kissfm.ua/KissFM_Deep'],
  ['live-15',"Radio ROKS · Hard'n'Heavy",'https://online.radioroks.ua/RadioROKS_HardnHeavy'],
  ['live-16',tr('Радіо Максимум'),'https://lux.radio.tvstitch.com/kyiv/max_adv_hd']
] as const
// Every silent stream costs up to 12 s, so a dead network reaches the game's
// own station after a few tries, not after the whole list.
const liveTries=3

// The same mute state follows the player between the modal and the city.
export const sound={muted:false}
// Read before the title starts, even when the settings panel has not loaded yet.
let musicOn=true
try{musicOn=localStorage.getItem('zp-music')!=='0'}catch{/* Storage may be unavailable. */}
// Opening the first hardware audio device can block for hundreds of ms.
// Reserve it while the phone is loading the driving controls. Leave playback
// and gesture-based resume to the station that actually owns the context.
let reserved:AudioContext|undefined
export function prepareRadio(){
  if(!musicOn||reserved)return
  try{
    reserved=new AudioContext()
    void reserved.suspend().catch(()=>{})
  }catch{/* The station can retry inside a gesture. */}
}
let intro:HTMLAudioElement|undefined
export function titleMusic(menu:HTMLDialogElement){
  const button=menu.querySelector<HTMLButtonElement>('#theme')!
  const theme=new Audio()
  const show=()=>{
    button.setAttribute('aria-pressed',String(sound.muted))
    button.title=sound.muted?tr('Увімкнути звук'):tr('Вимкнути звук')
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
    // Assigning src starts a load even when play() is still gesture-gated.
    if(!theme.hasAttribute('src'))theme.src=themeUrl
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
      if(start&&!intro)intro=theme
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
  // The launch handler removes #invite during capture. The original path
  // still identifies that gesture even after the target has been detached.
  const entersCity=(event:Event)=>event.composedPath().some(node=>
    node instanceof Element&&(node.id==='loading'||node.id==='playCity'))
  // Keep the release retry for touch browsers that need it for playback.
  let pressed:number|undefined
  menu.addEventListener('pointerdown',event=>{
    pressed=undefined
    if(entersCity(event))return
    pressed=event.pointerId
    play()
  })
  menu.addEventListener('pointerup',event=>{
    if(pressed!==event.pointerId)return
    pressed=undefined
    if(!entersCity(event))play()
  })
  menu.addEventListener('pointercancel',()=>{pressed=undefined})
  menu.addEventListener('keydown',event=>{if(!entersCity(event))play()})
  new MutationObserver(sync).observe(menu,{attributes:true,attributeFilter:['open']})
  sync()
}

// Everything the radio needs to know about the player and the city.
type Scene={hour:number;weather:string;paused:boolean;talking?:boolean}
type Own=typeof RadioOwn

export function radio(menu:HTMLDialogElement,notify:(message:string,ms?:number)=>void,{ownRadio,ownStations,hearing,driverStation}:Own){
  const button=document.getElementById('theme')!
  if(!menu.open)document.getElementById('soundSlot')!.append(button)
  button.hidden=false
  button.addEventListener('soundchange',()=>{if(stream)stream.muted=sound.muted||!volume})
  const select=document.querySelector<HTMLSelectElement>('#station')!
  const music=document.querySelector<HTMLInputElement>('#musicSound')!
  const toggle=document.querySelector<HTMLButtonElement>('#music')!
  const status=document.getElementById('radioStatus')!
  for(const [label,list] of [[tr('Прямий ефір'),stations.map(([id,name])=>[name,id])],[tr('Станції гри'),ownStations.map(s=>[s.name,s.id])]] as const){
    const group=document.createElement('optgroup')
    group.label=label
    for(const [name,id] of list)group.append(new Option(name,id))
    select.append(group)
  }
  const next=document.createElement('button')
  next.id='nextStation'
  next.innerHTML=tr('Наступна станція')+' <kbd>N</kbd>'
  const now=document.createElement('small')
  now.id='radioNow'
  toggle.after(next,now)
  const title=(id:string)=>[...select.options].find(o=>o.value===id)?.text??''
  const own=ownRadio(({kind,station,text})=>{
    if(kind==='track'){
      now.textContent=station+' · '+tr('«')+text+tr('»')
      if(place!=='parked')notify((place==='transit'?tr('У водія грає '):'')+station+' · '+tr('«')+text+tr('»'),3600)
    // The host never talks over a message the player needs.
    }else if(place!=='parked'&&!paused&&document.getElementById('toast')!.hidden)notify(station+': '+text,5200)
  },reserved)
  reserved=undefined
  // Automated camera runs must remain deterministic and network-free.
  const query=new URLSearchParams(location.search)
  const automated=query.has('qa')||query.has('reference')
  let enabled=!automated
  // The last station and a radio turned off by the player outlive the page.
  // Only the player's own choice is kept, never a blocked autoplay or a spare
  // station. The first visit starts with the first station.
  select.selectedIndex=0
  if(!automated)try{
    const kept=[...select.options].findIndex(o=>o.value===localStorage.getItem('zp-radio-station'))
    if(kept>0)select.selectedIndex=kept
    enabled=localStorage.getItem('zp-radio-off')!=='1'
  }catch{/* Storage may be unavailable. */}
  const keep=()=>{
    if(!automated)try{
      localStorage.setItem('zp-radio-station',select.value)
      localStorage.setItem('zp-radio-off',enabled?'0':'1')
    }catch{/* Keep the choice for this tab. */}
  }
  const loudness=radioLevel(automated)
  let stream:HTMLAudioElement|undefined,timer=0
  // Before the first frame the player's own volume already counts.
  let volume=.14*loudness.frame(false).live,place='none',paused=false,near=false,leaving=0
  let parked:[number,number]|undefined,driving=false,earphones=false,onFoot=true
  // What plays now: the driver's station in transit, an own station after a
  // failed live stream, otherwise the player's choice.
  let driver='',spare='',tuned=''
  const wanted=()=>driver||spare||select.value
  const isOn=()=>enabled&&(near||!onFoot)
  const stop=()=>{
    clearTimeout(timer)
    if(!stream)return
    stream.onerror=stream.onended=stream.onplaying=stream.onwaiting=null
    stream.pause()
    stream.removeAttribute('src')
    stream.load()
    stream=undefined
  }
  const silence=()=>{stop();own.stop();tuned=playing.station='';now.textContent=''}
  const tune=(attempt=0,dial=false,id=wanted(),asked=id)=>{
    stop()
    select.disabled=toggle.disabled=next.disabled=!musicOn
    loudness.enable(musicOn)
    if(!musicOn){own.close();tuned=playing.station=now.textContent='';status.textContent=tr('Музику вимкнено в налаштуваннях');return}
    status.textContent=isOn()?tr('Вимкнути радіо'):tr('Увімкнути радіо')
    if(!enabled||menu.open||intro||!near){silence();return}
    if(!id.startsWith('live-')){tuned=id;playing.station=title(id);own.play(id,dial);return}
    if(!navigator.onLine){fallBack('offline '+id);return}
    own.stop()
    const at=stations.findIndex(s=>s[0]===id)
    tuned=id;now.textContent=playing.station=title(id)
    const audio=stream=new Audio(stations[at][2])
    audio.muted=sound.muted||!volume
    audio.volume=volume
    const failed=(why='error')=>{
      // Ignore late failures from a station the player already left.
      if(stream!==audio)return
      telemetry?.used('radio-skip',id)
      if(attempt+1<liveTries){
        tune(attempt+1,false,stations[(at+1)%stations.length][0],asked)
      // Name the station the player asked for: the last one tried is only the
      // end of the line, and for the default it was always live-1.
      }else fallBack(why+' '+asked+(document.hidden?' hidden':''))
    }
    audio.onerror=()=>failed('error '+(audio.error?.code??0))
    audio.onended=()=>failed('ended')
    audio.onwaiting=()=>{clearTimeout(timer);timer=window.setTimeout(()=>failed('waiting'),12000)}
    audio.onplaying=()=>{
      clearTimeout(timer)
      notify(title(id))
    }
    timer=window.setTimeout(()=>failed('waiting'),12000)
    void audio.play().catch(error=>{
      if(stream!==audio)return
      if(error.name!=='NotAllowedError'){failed('error '+error.name);return}
      stop()
      enabled=false
      status.textContent=tr('Увімкнути радіо')
      window.addEventListener('pointerup',retry,{once:true})
      window.addEventListener('keydown',retry,{once:true})
    })
  }
  // A dead stream or no network leaves the car with the game's own station.
  // Why the live stream gave up, and which station: offline, error 1-4, ended or waiting.
  const fallBack=(why:string)=>{
    telemetry?.fault('radio',undefined,'',why)
    stop()
    spare=ownStations[0].id
    notify(tr('Прямий ефір недоступний · грає ')+ownStations[0].name,3600)
    tune()
  }
  const retry=(event:Event)=>{
    window.removeEventListener('pointerup',retry)
    window.removeEventListener('keydown',retry)
    if(!musicOn||event.target===toggle||(event as KeyboardEvent).code==='KeyR')return
    if(!stream&&!menu.open){enabled=true;tune()}
  }
  // A choice made on foot, or against the driver's taste, goes to earphones.
  const chosen=()=>{
    enabled=true;spare=''
    keep()
    telemetry?.used('radio',select.value)
    if(onFoot){earphones=near=true;driver='';volume=.14*loudness.frame(false).live;place='earphones'}
    tune(0,true)
  }
  const turnOff=()=>{
    enabled=earphones=false
    keep()
    telemetry?.used('radio','off')
    tune()
    notify(tr('Радіо вимкнено'))
  }
  const step=(includeOff=false)=>{
    if(!musicOn){notify(status.textContent!);return}
    const nextIndex=select.selectedIndex+1
    // R passes every station on its way to off, so its next round starts from
    // the first one. A radio turned off by the button keeps its station.
    if(includeOff&&isOn()&&nextIndex===select.options.length){select.selectedIndex=0;turnOff();return}
    if(!includeOff||isOn())select.selectedIndex=nextIndex%select.options.length
    notify(title(select.value))
    chosen()
  }
  music.checked=musicOn
  music.onchange=()=>{
    musicOn=music.checked
    if(!musicOn)telemetry?.used('off','radio')
    try{localStorage.setItem('zp-music',musicOn?'1':'0')}catch{/* Keep the choice for this tab. */}
    if(intro)intro.muted=sound.muted||!musicOn
    tune()
  }
  button.addEventListener('introend',()=>tune())
  select.onchange=chosen
  next.onclick=()=>step()
  // Only the live stations care about the network.
  window.addEventListener('online',()=>{if(spare||tuned.startsWith('live-')){spare='';tune()}})
  window.addEventListener('offline',()=>{if(tuned.startsWith('live-'))tune()})
  // Map arrival and resume close the same dialog as the play button.
  new MutationObserver(()=>tune()).observe(menu,{attributes:true,attributeFilter:['open']})
  tune()
  return {
    current:()=>isOn()?tuned||wanted():'',
    next:()=>step(),
    cycle:()=>step(true),
    toggle(){
      if(!musicOn){notify(status.textContent!);return}
      if(isOn()){turnOff();return}
      enabled=true;spare=''
      keep()
      if(onFoot&&!near)earphones=near=true
      tune()
    },
    // Called with the HUD, about nine times a second.
    frame(p:Player,scene:Scene){
      if(p.drive)parked=[p.x,p.z]
      if(p.drive&&!driving)earphones=false
      driving=p.drive
      onFoot=!p.drive
      paused=scene.paused
      const heard=hearing(p,parked,earphones)
      place=heard.place
      const level=loudness.frame(!!scene.talking)
      volume=.14*heard.gain*level.live
      if(stream){
        const mute=sound.muted||volume<.0005
        if(stream.muted!==mute)stream.muted=mute
        if(Math.abs(stream.volume-volume)>.002)stream.volume=volume
      }
      // Quieter behind the pause menu, where the stations are chosen by ear.
      if(paused)heard.gain*=.6
      own.place({...heard,gain:heard.gain*level.own},sound.muted||menu.open,scene)
      // In a bus the driver chooses, unless the player listens alone.
      const taste=p.trip&&place==='transit'?driverStation(p.trip.car.service):''
      const audible=heard.gain>.002
      if(audible){clearTimeout(leaving);leaving=0}
      if(audible&&!near||taste!==driver){
        near=audible;driver=taste
        if(wanted()!==tuned||!enabled)tune()
      }else if(!audible&&near&&!leaving)
        // Walking back within a few seconds finds the same song.
        leaving=window.setTimeout(()=>{leaving=0;near=false;tune()},8000)
    }
  }
}

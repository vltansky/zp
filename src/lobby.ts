import {manualMove,canRecover} from './siteBridge.ts'
import {offerDesktop} from './desktopDownload.ts'
import {exitButton} from './exitApp.ts'
import {sample,tuningPreview} from './tuningPreview.ts'
import {tuningPanel} from './tuningPanel.ts'
import {lockedPaint,markPaint,previewPaint} from './paintPreview.ts'
import {configurePlayerAccount,openPlayerAccount,prepareHostedSignIn,loginOffer,rememberProvider,wixSocialUrl} from './accountEntry.ts'
import type {Tell} from './carStage.ts'
import {players} from './playerCount.ts'
import {garagePhotos} from './garagePhotos.ts'
import {initialSpawn,saveHome,savedHome,type Home} from './homeSave.ts'
import {english,placeName,switchLanguage,tr} from './i18n.ts'
import {askCities,shownCities,startCity,type Cities} from './cityList.ts'
import {keptCity} from './citySeat.ts'
import {cityNumber,configuredCity,endpoint} from './cityWire.ts'
import {commitName,savedNick} from './playerProfile.ts'
import {nickTerms,signInTerms} from './playerTerms.ts'
import {activeSeconds} from './playRewards.ts'
import {paintCount,colours,coloursKey,factory,readColours} from './palette.ts'
import {accountsEnabled,chosenCarKey,hostedAccounts,playerStore,saveScope} from './playerSave.ts'
import {rides,type Ride} from './rides.ts'
import {telemetry} from './telemetry.ts'
import {season,switchSeason,type Season} from './season.ts'
import {icon} from './controlIcons.ts'
import {own as pass} from './roleBadge.ts'
import {vipCar} from './carChoice.ts'
import {poweredBy} from './poweredBy.ts'
import {driveNote,locked,vipNote,watchVip} from './vipCars.ts'
import {savedSpawnChoice,saveSpawnChoice,type SpawnChoice} from './spawnChoice.ts'
import {savedVisit,type Visit} from './lastVisit.ts'
import type {Hit} from './addressSearch.ts'
import type {Place,Point} from './types.ts'

tuningPreview.load=()=>import('./carStage.ts')

// The start lobby: pick a place, then a car and its colour, while the city loads
// behind the pictures. Nothing here needs Three.js, so it answers at once. The
// car itself is drawn by a worker, see carStage.ts.
type Pick={car:number;colour:number;nick:string;ride?:Ride;weather:string;hour?:number}
export type Start={
  /** The pose of a picture. */
  at?:Place
  /** The player's own start: home, an address, a random place. */
  own?:{choice?:SpawnChoice;home?:Home}
  /** Where the player left off. */
  last?:Visit
  /** Open the city map on arrival. */
  map?:boolean
}
export type Lobby={
  /** The start of this visit. An empty one is the usual start on the avenue. */
  place:Promise<Start>
  /** What is highlighted until then: the city builds there while the player looks around. */
  likely:()=>Start
  picked?:Start
  ready:Promise<Pick>
  /** Settled or at rest under the player's eyes, so the city can already be drawn with it. */
  wish:Partial<Pick>
  /** Resolves at the next change of the wish. */
  changed:()=>Promise<void>
  /** The city waits only for the player now. */
  loaded:()=>void
  /** Clears the lobby away. True when the flight over the avenue may follow. */
  leave:(riding:boolean)=>boolean
}

type Panel={id:string;title:string;note:string;at?:[from:Point,towards:Point]}
// `at`: where the car stands and what it faces. The avenue keeps its own start.
const places:readonly Panel[]=[
  {id:'april',title:tr('Соборний'),note:tr('Проспект біля 12 Квітня')},
  {id:'dam',title:tr('ДніпроГЕС'),note:tr('Просто на греблі'),at:[[-1453,-1917.6],[-1488.9,-1969.2]]},
  {id:'island',title:tr('Хортиця'),note:tr('Біля Запорозької Січі'),at:[[-2619.5,-796],[-2621,-816]]},
  {id:'bridge',title:tr('Мости'),note:tr('З міста на Хортицю'),at:[[-1610,339.5],[-1748.7,428.6]]},
  {id:'own',title:tr('Додому'),note:tr('Дім, адреса або точка на мапі')}
]
// Roughly where each picture was taken, to show a familiar one for the last visit.
// It has its own view of the place, or the same picture would stand twice in the row.
const around:readonly (readonly [id:string,at:Point])[]=[['april',[63,-489]],['dam',[-1453,-1918]],['island',[-2620,-796]],['bridge',[-1610,340]]]
const vaz=english?'VAZ-':'ВАЗ-'
// The cars of the transport menu in its order: what is kept, what is shown.
const cars:readonly (readonly [kept:string,shown:string])[]=[
  ['VAZ-2107',vaz+'2107'],['ВАЗ-2109',vaz+'2109'],['ЗАЗ-1102 Таврія',tr('ЗАЗ-1102 Таврія')],['Daewoo Nexia','Daewoo Nexia'],
  ['ЗАЗ-968М Запорожець',tr('ЗАЗ-968М Запорожець')],['ЗАЗ-965 Запорожець',tr('ЗАЗ-965 Запорожець')],['Daewoo Lanos','Daewoo Lanos'],
  ['VAZ-2104',vaz+'2104'],['VAZ-2101',vaz+'2101'],['Škoda Octavia','Škoda Octavia'],['Chevrolet Aveo','Chevrolet Aveo'],
  ['BMW M5','BMW M5'],['Audi RS6','Audi RS6']
]
const flying:readonly Ride[]=['stork','heli','boat']
// The groups of the strip. Cars are numbers in the order above.
const kindGroups:readonly {title:string;kinds:readonly (number|Ride)[]}[]=[
  // The player's own car comes first here, see kindsOf.
  {title:tr('Радимо'),kinds:['stork','heli']},
  {title:tr('Авто'),kinds:cars.map((_,i)=>i)},
  {title:tr('Небо й вода'),kinds:flying},
  {title:tr('Міський транспорт'),kinds:rides.map(r=>r.id).filter(id=>!flying.includes(id)&&id!=='foot')},
  {title:tr('Пішки'),kinds:['foot']}
]
// The quick places of the game's own start picker.
const quick:readonly (readonly [id:string,name:string])[]=[['festival',tr('Площа Фестивальна')],['damba',tr('Дамба')],['station',tr('Запоріжжя I')]]
// The weather of the pause menu, under the same names. The first is how the season opens.
const skies=(when:Season):readonly (readonly [id:string,pic:string,name:string])[]=>when==='winter'
  ?[['Clear','sun',tr('Ясно')],['Rain','snow',tr('Снігопад')],['Overcast','cloud',tr('Хмарно')],['Mist','mist',tr('Туман')],['Storm','snow',tr('Хуртовина')]]
  :[['Clear','sun',tr('Ясно')],['Overcast','cloud',tr('Хмарно')],['Rain','rain',tr('Дощ')],['Mist','mist',tr('Туман')],['Storm','storm',tr('Гроза')]]
const weathers=skies(season)
const startKey='zp-lobby-start',placeKey='zp-lobby-place',rideKey='zp-lobby-ride'
const picture=(name:string)=>'/zp/lobby/'+name+'.webp'
const read=<T>(get:()=>T)=>{try{return get()}catch{return undefined/* Storage may be blocked. */}}

export function openLobby(tips:()=>void):Lobby{
  const loading=document.getElementById('loading')!
  const root=document.createElement('div')
  root.id='lobby'
  loading.append(root)
  let settle!:(p:Start)=>void,settleReady!:(p:Pick)=>void
  let wake=()=>{}
  const settlePlace=(p:Start)=>{lobby.picked=p;telemetry?.lobby('place');if(!placeSettled){placeSettled=true;settle(p)}}
  let placeSettled=false
  const lobby:Lobby={place:new Promise(r=>settle=r),likely:highlighted,wish:{},changed:()=>new Promise(r=>wake=r),ready:new Promise(r=>settleReady=r),leave,loaded:()=>{loading.dataset.ready='';telemetry?.lobby('ready');cityReady=true;if(!returning())touched=performance.now();consider()}}
  // An account may bring its home and last start a moment later.
  let choice:SpawnChoice|{kind:'home'}|{kind:'map'}|undefined,label='',asHome=false,home=savedHome()
  const kept=()=>{
    const saved=savedSpawnChoice()
    return saved&&saved.kind!=='default'?saved:home?{kind:'home'} as const:undefined
  }
  choice=kept()
  // The last visit stands first. An account may bring it a moment later.
  let last=savedVisit()
  let panels=listed()
  function listed():readonly Panel[]{
    if(!last)return places
    const {ride,car,street,weather}=last,kind=rides.find(r=>r.id===ride)?.name??cars.find(c=>c[0]===car)?.[1]
    const sky=skies(last.season).find(w=>w[0]===weather)?.[2]
    return [{id:'last',title:tr('Продовжити'),note:[street&&placeName(street),last.foot?tr('Пішки'):kind,sky].filter(Boolean).join(' · ')},...places]
  }
  function scene({id}:Panel,when=season){
    if(id!=='last')return picture(id+'-'+when)
    const far=([,[x,z]]:typeof around[number])=>Math.hypot(x-last!.p[0],z-last!.p[1])
    const near=around.reduce((a,b)=>far(b)<far(a)?b:a)
    return picture((far(near)<900?near[0]:'own')+'-last-'+when)
  }
  let own=panels.length-1
  let open=last?0:panels.findIndex(p=>p.id===read(()=>localStorage.getItem(placeKey)))
  if(open<0||open===own&&!choice)open=choice?own:0
  let stopCounting=()=>{},settleServer=()=>{}
  // The last answer of the relay, so the number is there at once on the next step.
  let known:Cities|undefined
  let weather=weathers[0]

  function element<K extends keyof HTMLElementTagNameMap>(parent:Element,tag:K,className='',text=''){
    const e=document.createElement(tag)
    e.className=className;e.textContent=text
    parent.append(e)
    return e
  }
  function button(parent:Element,className:string,text:string,click:()=>void){
    const b=element(parent,'button',className,text)
    b.type='button';b.onclick=click
    return b
  }
  const placeEvents=new AbortController()
  // Where the player is in the lobby, for the auto-enter and for the exit report.
  let here:'place'|'sky'|'garage'|'wait'='place'
  let cityReady=false,went:'go'|'auto'|undefined,stayed=false
  // What the open step would start with. The garage knows its own car and nickname.
  let garagePick:(()=>Pick|undefined)|undefined
  let garageBegin:(auto:boolean)=>void=()=>{}
  function phase(name:'place'|'sky'|'garage'|'wait'){
    if(name!=='place')placeEvents.abort()
    stopCounting()
    here=name
    if(name==='wait')stopAuto()
    root.replaceChildren()
    loading.dataset.lobby=name
  }

  function account(parent:Element){
    if(!accountsEnabled)return
    if(hostedAccounts){
      const vip=button(parent,'vip','♛ VIP',()=>openPlayerAccount('vip'))
      const balance=element(vip,'span')
      const refresh=()=>{
        const minutes=Math.ceil(pass.remaining/60)
        balance.textContent=minutes?(minutes>=60?Math.floor(minutes/60)+tr('год')+' ':'')+minutes%60+tr('хв'):''
      }
      refresh()
      watchVip(refresh,placeEvents.signal)
    }
    const name=()=>saveScope?savedNick()||tr('Обліковий запис'):tr('Увійти')
    const b=button(parent,'account',name(),()=>{
      if(saveScope||!hostedAccounts)openPlayerAccount('connect')
      else signIn()
    })
    if(saveScope)b.title=tr('Прогрес зберігається')
  }
  function signIn(){
    const dialog=element(root,'dialog','signIn')
    dialog.setAttribute('aria-labelledby','lobbySignIn')
    element(dialog,'h2','',tr('Увійти, щоб зберегти прогрес')).id='lobbySignIn'
    element(dialog,'p','',tr('Нік, авто, дім і відкриті місця будуть з вами на будь-якому пристрої.'))
    for(const [id,title] of [['google','Google'],['facebook','Facebook']] as const){
      const link=element(dialog,'a','plain',title)
      link.href=wixSocialUrl(id)
      link.onclick=()=>{prepareHostedSignIn('connect',id);rememberProvider(id)}
    }
    element(dialog,'p','terms').innerHTML=signInTerms()
    button(dialog,'plain',tr('Інші способи входу'),()=>{dialog.close();openPlayerAccount('connect')})
    if(canRecover())button(dialog,'plain',tr('Відновити прогрес з іншого сайту'),manualMove)
    button(dialog,'quiet',tr('Закрити'),()=>dialog.close())
    dialog.onkeydown=e=>e.stopPropagation()
    dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
    dialog.onclose=()=>dialog.remove()
    dialog.showModal()
    loginOffer('lobby')
  }
  // Everybody online, and which server to join. Without a choice it is the first one with people and a free seat.
  // Later steps show the number only, as the server is settled by then.
  function count(parent:Element,choosing=false){
    const line=element(parent,'div','online'),total=element(line,'span')
    const open=button(line,'server','',()=>toggle(list.hidden===true)),list=element(line,'div','servers')
    const host=document.querySelector<HTMLMetaElement>('meta[name="zp-relay"]')?.content??''
    const url=new URL(location.href),address=endpoint(url,configuredCity(url,host))
    const linked=cityNumber(url.searchParams),kept=keptCity()
    let cities:Cities=known??{seats:0,online:[]},mine=linked??kept
    line.hidden=list.hidden=true
    list.setAttribute('role','menu')
    open.setAttribute('aria-haspopup','menu')
    const title=(id:number)=>tr('Сервер')+' '+id
    function toggle(show:boolean){
      list.hidden=!show
      open.setAttribute('aria-expanded',String(show))
      if(show)(list.querySelector<HTMLElement>('[aria-checked=true]')??list.querySelector('button'))?.focus()
    }
    function draw(){
      const now=startCity(cities,mine),servers=shownCities(cities.online),had=list.contains(document.activeElement)
      total.textContent=players(cities.online.reduce((n,k)=>n+k,0))+' '+tr('онлайн')
      open.hidden=!choosing||servers.length<2
      if(open.hidden)toggle(false)
      open.textContent=now?title(now):tr('Сервер')
      list.replaceChildren(...servers.map(n=>{
        const online=cities.online[n-1],full=online>=cities.seats
        const b=button(list,'',title(n),()=>{mine=n;toggle(false);draw();open.focus()})
        b.setAttribute('role','menuitemradio')
        b.setAttribute('aria-checked',String(n===now))
        b.disabled=full
        element(b,'small','',full?tr('заповнений'):players(online))
        return b
      }))
      if(had)list.querySelector<HTMLElement>('[aria-checked=true]')?.focus()
    }
    line.onkeydown=e=>{
      if(list.hidden)return
      const items=[...list.querySelectorAll<HTMLElement>('button:enabled')],at=items.indexOf(document.activeElement as HTMLElement)
      const step=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0
      if(step){e.preventDefault();items[(at+step+items.length)%items.length]?.focus()}
      if(e.key==='Escape'){toggle(false);open.focus()}
      e.stopPropagation()
    }
    const outside=(e:Event)=>{if(!list.hidden&&!line.contains(e.target as Node))toggle(false)}
    document.addEventListener('pointerdown',outside)
    const ask=async()=>{
      if(document.hidden)return
      const reply=address?await askCities(address):undefined
      line.hidden=!reply?.online.some(Boolean)
      if(reply){known=cities=reply;draw()}
    }
    if(known){line.hidden=!known.online.some(Boolean);draw()}
    void ask()
    const timer=setInterval(()=>void ask(),20000)
    // The relay reads the choice from the address, like an invitation's. A kept seat gives the same name back by itself.
    if(choosing)settleServer=()=>{
      const now=startCity(cities,mine)
      if(!now||now===(linked??kept??1))return
      const at=new URL(location.href)
      at.searchParams.set('city',String(now))
      history.replaceState(history.state,'',at)
    }
    stopCounting=()=>{clearInterval(timer);document.removeEventListener('pointerdown',outside)}
  }

  async function search(chosen:(hit:Hit)=>void){
    const {addressPanel}=await import('./addressPanel.ts')
    if(root.querySelector('#search'))return
    const panel=addressPanel(root as HTMLElement,[],()=>[63,-489],hit=>{chosen(hit);panel.dialog.close()})
    panel.dialog.addEventListener('close',()=>panel.dialog.remove())
    panel.dialog.showModal()
    panel.opened()
  }

  // The second step: the chosen place on the whole screen in every weather.
  // The season is fixed per page, so the other one opens this step again.
  function sky(start:Start){
    phase('sky')
    const view=element(root,'div','view')
    view.style.backgroundImage=`url(${scene(panels[open])})`
    element(root,'div','falling')
    const head=element(root,'header')
    element(head,'h1','',tr('Яка погода?'))
    count(head)
    const foot=element(root,'div','skyFoot')
    element(foot,'p','',panels[open].title)
    const name=element(foot,'h2')
    const seasons=element(foot,'div','seasons'),list=element(foot,'div','weathers')
    const next=button(foot,'go',tr('Поїхали'),depart)
    progress(next)
    button(foot,'next',tr('Далі'),garage)
    seasons.role=list.role='group'
    seasons.ariaLabel=tr('Сезон')
    list.ariaLabel=tr('Погода')
    for(const [id,title] of [['winter',tr('Зима')],['summer',tr('Літо')]] as const)
      button(seasons,'',title,()=>{
        if(id===season)return
        read(()=>{
          sessionStorage.setItem('zp-lobby','1')
          sessionStorage.setItem('zp-retry','1')
          sessionStorage.setItem(startKey,JSON.stringify({open,start}))
        })
        // Show the picture first, so the new page opens with the one already on the screen.
        const image=new Image()
        image.src=scene(panels[open],id)
        void image.decode().catch(()=>{}).then(()=>{
          view.style.backgroundImage=`url(${image.src})`
          switchSeason(id)
        })
      }).setAttribute('aria-pressed',String(id===season))
    const items=weathers.map(w=>{
      const b=button(list,'','',()=>{weather=w;draw()})
      b.innerHTML=icon(w[1])
      b.append(w[2])
      return b
    })
    function draw(){
      name.textContent=weather[2]
      items.forEach((b,i)=>b.setAttribute('aria-pressed',String(weathers[i]===weather)))
      root.dataset.sky=season+weather[0]
    }
    root.onkeydown=e=>{
      const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
      if(!step)return
      e.preventDefault()
      weather=weathers[(weathers.indexOf(weather)+step+weathers.length)%weathers.length]
      draw()
    }
    draw()
    next.focus({preventScroll:true})
  }

  function choosePlace(){
    phase('place')
    const head=element(root,'header')
    const title=element(head,'div','title')
    element(title,'h1','',tr('Звідки почнемо?'))
    count(title,true)
    const updates=element(title,'a','lobbyUpdates')
    updates.href='https://t.me/zp_game_updates'
    updates.target='_blank'
    updates.rel='noopener'
    updates.innerHTML=icon('send')+tr('Новини в Telegram')
    const tools=element(head,'div','tools')
    account(tools)
    offerDesktop(tools,'lobby')
    const languages=element(tools,'div','languages')
    for(const [id,name,short] of [['uk',`Українська`,'UA'],['en','English','EN']] as const){
      const b=button(languages,'',name,()=>switchLanguage(id,()=>sessionStorage.setItem('zp-lobby','1')))
      b.dataset.short=short
      b.setAttribute('aria-pressed',String((id==='en')===english))
    }
    exitButton(tools,'lobby')
    tools.insertAdjacentHTML('beforeend',poweredBy)
    const row=element(root,'div','places'+(last?' returning':''))
    const items=panels.map((p,i)=>{
      const item=element(row,'section')
      item.style.backgroundImage=`url(${scene(p)})`
      // The whole picture opens a place. Only the open one shows its buttons.
      const name=button(item,'name',p.title,()=>show(i,true))
      const note=element(item,'p','',p.note)
      const starts=i===own?element(item,'div','starts'):undefined
      const actions=element(item,'div','actions')
      // «Поїхали» starts at once with the saved car and weather; «Грати» goes on to choose them.
      const go=button(actions,'go',tr('Поїхали'),()=>{if(choose(false))depart()})
      progress(go)
      button(actions,'next',tr('Грати'),()=>choose(false))
      button(actions,'plain',tr('Грати соло'),()=>choose(true))
      return {item,name,note,go,actions,starts}
    })
    const mine=items[own]
    function starts(){
      const list=mine.starts!
      list.replaceChildren()
      const pick=(next:typeof choice,text='')=>{choice=next;label=text;asHome=false;starts();mine.go.focus({preventScroll:true})}
      const find=button(list,'find',label||tr('Вулиця, будинок або місце'),()=>void search(hit=>pick({kind:'point',p:hit.target},hit.label)))
      find.setAttribute('aria-pressed',String(!!label))
      const add=(kind:'home'|'point'|'random'|'map',text:string,next:typeof choice)=>
        button(list,'chip',text,()=>pick(next)).setAttribute('aria-pressed',String(!label&&choice?.kind===kind))
      if(home)add('home',tr('Мій дім'),{kind:'home'})
      const saved=savedSpawnChoice()
      if(saved?.kind==='point')
        button(list,'chip',tr('Минулий старт'),()=>pick(saved)).setAttribute('aria-pressed',String(!label&&choice?.kind===saved.kind))
      for(const [id,name] of quick)button(list,'chip',name,()=>pick({kind:'place',id}))
        .setAttribute('aria-pressed',String(!label&&choice?.kind==='place'&&choice.id===id))
      add('random',tr('Випадкове місце'),{kind:'random'})
      add('map',tr('На мапі'),{kind:'map'})
      if(label){
        const line=element(list,'label','keep'),box=element(line,'input')
        box.type='checkbox';box.checked=asHome;box.onchange=()=>{asHome=box.checked}
        line.append(tr('Зберегти як мій дім'))
      }
      mine.note.textContent=choice?.kind==='map'?tr('Мапа відкриється, щойно завантажиться місто'):panels[own].note
    }
    function show(i:number,focus=false){
      open=i
      items.forEach(({item,name,actions,starts},k)=>{
        item.classList.toggle('open',k===i)
        name.setAttribute('aria-expanded',String(k===i))
        actions.inert=k!==i
        if(starts)starts.inert=k!==i
      })
      if(focus)items[i].go.focus({preventScroll:true})
    }
    starts()
    void initialSpawn().then(()=>{
      // The account knows where this player left off on another device.
      if(!last&&root.contains(row)&&(last=savedVisit())){
        panels=listed();own=panels.length-1;open=0
        return choosePlace()
      }
      const before=home
      home=savedHome()
      if(label||JSON.stringify(before)===JSON.stringify(home)&&choice)return
      choice??=kept()
      if(root.contains(row))starts()
    })
    root.onkeydown=e=>{
      const step=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0
      if(!step||e.target instanceof HTMLInputElement)return
      e.preventDefault()
      show((open+step+panels.length)%panels.length,true)
    }
    show(open,true)
    function choose(solo:boolean){
      // Nowhere picked yet: the button asks for the address instead.
      if(open===own&&!choice){mine.starts!.querySelector('button')!.click();return false}
      const panel=panels[open]
      if(panel.id!=='last')read(()=>localStorage.setItem(placeKey,panel.id))
      read(()=>sessionStorage.setItem('zp-solo',solo?'1':'0'))
      if(!solo)settleServer()
      if(panel.id==='last'){goOn();return false}
      if(open===own)keepOwn()
      const start=highlighted()
      settlePlace(start)
      sky(start)
      return true
    }
  }
  // Everything is as it was, so the only thing left is to wait for the city.
  function goOn(auto=false){
    const {season:when,car,colour,ride,foot,weather,hour}=last!
    if(when!==season){
      read(()=>{
        sessionStorage.setItem('zp-lobby','1')
        // The player has pressed already, so the city loads without another gesture.
        sessionStorage.setItem('zp-retry','1')
        sessionStorage.setItem(startKey,JSON.stringify({open,start:{last}}))
      })
      return switchSeason(when)
    }
    wait()
    settlePlace({last})
    went=auto?'auto':'go'
    if(!auto)telemetry?.lobby('go')
    settleReady({car:Math.max(0,cars.findIndex(c=>c[0]===car)),colour:colours.slice(0,paintCount(activeSeconds())).findIndex(c=>c.id===colour)+1,
      nick:savedNick(),ride:foot?undefined:ride,weather,hour})
  }
  function highlighted():Start{
    const {id,title,at}=panels[open]
    // The other season opens a new page, so this one may as well build the avenue.
    if(id==='last')return last!.season===season?{last}:{}
    if(open!==own)return {at:at&&{id,name:title,current:title,note:'',p:at[0],target:at[1]}}
    if(!choice)return {}
    if(choice.kind==='map')return {map:true}
    return {own:choice.kind==='home'?{home}:{choice}}
  }
  function keepOwn(){
    if(!choice||choice.kind==='map'||choice.kind==='home')return
    const saved=choice
    read(()=>{
      if(saved.kind==='point'&&asHome){
        const [x,z]=saved.p
        saveHome({p:[x,z],target:[x,z-1]})
        saveSpawnChoice(null)
      }else saveSpawnChoice(saved)
    })
  }

  function garage(){
    phase('garage')
    telemetry?.lobby('weather')
    lobby.wish.weather=weather[0]
    wake()
    const paints=readColours(read(()=>localStorage.getItem(coloursKey)),read(()=>localStorage.getItem('zp-purse')))
    // Colours stay on the device. A new one knows only that of the last car, from the account.
    const mine=cars.findIndex(c=>c[0]===last?.car)
    if(mine>=0&&last?.colour&&read(()=>localStorage.getItem(coloursKey))===null)paints[factory[mine][0]]=last.colour
    const elapsed=activeSeconds(),unlocked=paintCount(elapsed)
    let preview=0
    const colourOf=(i:number)=>colours.slice(0,unlocked).findIndex(c=>c.id===paints[factory[i][0]])+1
    const saved=cars.findIndex(([name])=>name===read(()=>playerStore.getItem(chosenCarKey)))
    // The last ones first. Somebody new gets our advice instead.
    const recent=(last?.recent??[]).map(name=>rides.find(r=>r.id===name)?.id??cars.findIndex(c=>c[0]===name))
      .filter(k=>k!==-1&&!(typeof k==='number'&&locked(k)))
    const groups=recent.length?[{title:tr('Недавні'),kinds:recent},...kindGroups]:kindGroups
    const advice=groups.length-kindGroups.length
    // A member's pass comes a moment later. Until then their VIP car waits here locked.
    let car=typeof recent[0]==='number'?recent[0]:saved<0||locked(saved)&&!saveScope?2:saved,colour=colourOf(car)
    // Without a ride the player drives the car. The car stays theirs either way.
    let ride:Ride|undefined=recent.length?typeof recent[0]==='string'?recent[0]:undefined:rides.find(r=>r.id===read(()=>localStorage.getItem(rideKey)))?.id
    element(root,'div','yard').style.backgroundImage=`url(${scene(panels[open])})`
    count(element(root,'header'))
    const stage=element(root,'div','stage')
    // The picture holds the place until the worker has drawn the same car.
    const poster=element(stage,'img')
    poster.alt=''
    const canvas=element(stage,'canvas')
    const turn=element(stage,'p','hint',tr('Покрутіть'))
    canvas.addEventListener('pointerdown',()=>turn.remove(),{once:true})
    let live:{show:(model:number|Ride,hex?:number,tuning?:number)=>void;stop:()=>void}|undefined,left=false
    const seen=(m:Tell)=>{
      if(m.type==='shown')stage.classList.toggle('live',m.model===(ride??car))
      else{
        console.warn('Lobby car',m.model,m.reason)
        if(m.model===-1){live?.stop();live=undefined;turn.remove()}
      }
    }
    void tuningPreview.load!().then(({carStage})=>{
      if(left)return
      live=carStage(canvas,seen)
      if(live)live.show(ride??car,hex(),draft)
      else turn.remove()
    }).catch(()=>turn.remove())
    const hex=()=>ride?undefined:colours[(preview||colour)-1]?.hex??(car>6?factory[car][1]:undefined)

    const card=element(root,'div','card')
    const name=element(card,'h2'),about=element(card,'p','about')
    const swatches=element(card,'div','paints')
    swatches.setAttribute('role','group');swatches.setAttribute('aria-label',tr('Колір авто'))
    const paint=[tr('Заводський колір'),...colours.map(c=>c.name)].map((title,n)=>{
      const b=button(swatches,n?'':'stock','',()=>{
        // Keep the preview out of the start request, prewarm and saved paints.
        preview=n>unlocked?n:0
        if(preview)previewPaint(n)
        else{
          colour=n
          if(colours[n-1]?.seconds)telemetry?.used('reward-equip',colours[n-1].id)
        }
        draw()
      })
      markPaint(b,n,elapsed,title)
      if(n)b.style.setProperty('--paint','#'+colours[n-1].hex.toString(16).padStart(6,'0'))
      return b
    })
    const sketch=element(stage,'canvas','tuneSketch')
    sketch.width=360;sketch.height=128
    let draft=0
    const tune=tuningPanel(code=>{
      draft=code
      const fallback=!ride&&!tune.root.hidden
      stage.classList.toggle('tuneFallback',fallback)
      if(fallback)sample(sketch,hex()??factory[car][1],code)
      if(!ride)live?.show(car,hex(),code)
    })
    const change=button(card,'tuneTab',tr('Тюнінг'),()=>{
      tune.root.hidden=!tune.root.hidden
      swatches.hidden=!tune.root.hidden
      change.textContent=tune.root.hidden?tr('Тюнінг'):tr('Фарба')
      tune.refresh(car)
    })
    tune.root.hidden=true
    card.append(tune.root)
    const nickLabel=element(card,'label','',tr('Нік у грі')),nick=element(nickLabel,'input')
    nick.maxLength=20;nick.placeholder=tr('Гість');nick.autocomplete='off';nick.value=savedNick()
    nickTerms(nick)
    const strip=element(root,'div','strip')
    strip.setAttribute('role','group');strip.setAttribute('aria-label',tr('Авто'))
    const tabs=element(root,'div','kinds')
    tabs.setAttribute('role','group');tabs.setAttribute('aria-label',tr('Транспорт'))
    const kindsOf=(i:number)=>i===advice?[car,...groups[i].kinds]:groups[i].kinds
    const kinds=groups.map((g,i)=>button(tabs,'',g.title,()=>{
      const list=kindsOf(i)
      take([ride??car,car].find(k=>list.includes(k))??list[0],i)
    }))
    const shot=(id:Ride)=>picture('cars/'+(id==='foot'?id+'-'+season:id))
    // One kind may stand in two groups, so the open group is kept apart from the choice.
    let group=0,thumbs:HTMLButtonElement[]=[]
    function take(kind:number|Ride,into=group){
      preview=0
      if(typeof kind==='number'){ride=undefined;car=kind;colour=colourOf(kind)}
      else ride=kind
      if(into!==group){group=into;fill()}
      draw()
    }
    function fill(){
      strip.replaceChildren()
      thumbs=kindsOf(group).map(kind=>{
        const b=button(strip,'','',()=>take(kind)),image=element(b,'img')
        image.alt='';image.src=typeof kind==='number'?garagePhotos[kind]:shot(kind)
        b.toggleAttribute('data-vip',typeof kind==='number'&&vipCar(kind))
        b.append(typeof kind==='number'?cars[kind][1]:rides.find(r=>r.id===kind)!.name)
        return b
      })
    }
    const shut=()=>!ride&&locked(car)
    // It stays in reach of the keyboard, so the reason on it can be read.
    const go=button(root,'go',tr('Поїхали'),()=>begin(false))
    // The car and nickname as they stand, or nothing while a locked VIP car is chosen.
    garagePick=()=>shut()?undefined:{car,colour,ride,nick:commitName(nick).nick,weather:weather[0]}
    const begin=garageBegin=(auto:boolean)=>{
      if(shut()){
        if(auto)return
        if(hostedAccounts)openPlayerAccount('vip')
        return
      }
      const all={...paints}
      if(colour)all[factory[car][0]]=colours[colour-1].id
      else delete all[factory[car][0]]
      read(()=>localStorage.setItem(coloursKey,JSON.stringify(all)))
      read(()=>localStorage.setItem(rideKey,ride??''))
      if(!ride&&colours[colour-1]?.seconds)telemetry?.used('reward-start',colours[colour-1].id)
      const pick=garagePick!()!
      went=auto?'auto':'go'
      left=true
      clearTimeout(resting)
      meter.disconnect()
      watching.abort()
      live?.stop()
      wait()
      if(!auto)telemetry?.lobby('go')
      settleReady(pick)
    }
    // The button fills up while the city loads, and can be pressed all the while.
    const load=element(go,'small'),percent=loading.querySelector('.loadTrack span')
    load.ariaHidden='true'
    const tell=()=>{load.textContent='ready' in loading.dataset?tr('Місто готове'):tr('Завантаження')+' '+(percent?.textContent??'')}
    const meter=new MutationObserver(tell)
    if(percent)meter.observe(percent,{childList:true,characterData:true,subtree:true})
    meter.observe(loading,{attributeFilter:['data-ready']})
    tell()
    const watching=new AbortController()
    watchVip(()=>{lock();if(!ride)tune.refresh(car)},watching.signal)
    function lock(){
      const blocked=shut()
      go.ariaDisabled=String(blocked&&!hostedAccounts)
      go.classList.toggle('unlock',blocked&&hostedAccounts)
      go.firstChild!.textContent=blocked?(hostedAccounts?tr('Відкрити VIP'):vipNote()):tr('Поїхали')
      load.hidden=blocked
    }
    // A car looked at for a moment is not worth a picture of the city.
    let resting:number|undefined
    function draw(){
      lock()
      clearTimeout(resting)
      if(!ride&&!shut())resting=window.setTimeout(()=>{lobby.wish.car=car;lobby.wish.colour=colour;wake()},900)
      stage.classList.remove('live')
      const kind=ride??car,other=rides.find(r=>r.id===ride)
      poster.src=ride?shot(ride):picture('cars/'+car+'-'+(preview||colour))
      change.hidden=!!ride
      if(ride){
        stage.classList.remove('tuneFallback')
        tune.root.hidden=true
        change.textContent=tr('Тюнінг')
        live?.show(kind,hex())
      }else tune.refresh(car)
      name.textContent=other?.name??cars[car][1]
      about.textContent=preview?lockedPaint(preview,elapsed):other?.note??driveNote(car)
      swatches.hidden=!!ride||!tune.root.hidden
      kinds.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===group)))
      const at=kindsOf(group).indexOf(kind)
      thumbs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===at)))
      for(const [row,b] of [[strip,thumbs[at]],[tabs,kinds[group]]])row.scrollLeft=b.offsetLeft-(row.clientWidth-b.offsetWidth)/2
      if(ride)return
      paint[0].style.setProperty('--paint','#'+factory[car][1].toString(16).padStart(6,'0'))
      paint.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===colour)))
      // Keep a colour tried on one car when the player looks at another.
      if(colour)paints[factory[car][0]]=colours[colour-1].id
      else delete paints[factory[car][0]]
    }
    root.onkeydown=e=>{
      const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
      if(e.target===nick){
        if(e.key==='Enter'&&!e.isComposing)go.click()
        return
      }
      if(!step)return
      e.preventDefault()
      const all=groups.flatMap((_,i)=>kindsOf(i).map(kind=>({kind,i})))
      const at=all.findIndex(k=>k.i===group&&k.kind===(ride??car)),next=all[(at+step+all.length)%all.length]
      take(next.kind,next.i)
    }
    // A tram or a boat kept from the last visit opens its own group.
    group=Math.max(0,groups.findIndex((_,i)=>kindsOf(i).includes(ride??car)))
    fill()
    draw()
    go.focus({preventScroll:true})
  }

  // «Поїхали» on the place and weather steps: into the city with the car, colour and
  // ride the garage would offer, and the weather chosen so far or the season's own.
  function keptPick():Pick{
    const paints=readColours(read(()=>localStorage.getItem(coloursKey)),read(()=>localStorage.getItem('zp-purse')))
    const mine=cars.findIndex(c=>c[0]===last?.car)
    if(mine>=0&&last?.colour&&read(()=>localStorage.getItem(coloursKey))===null)paints[factory[mine][0]]=last.colour
    const unlocked=paintCount(activeSeconds())
    const saved=cars.findIndex(([name])=>name===read(()=>playerStore.getItem(chosenCarKey)))
    const recent=(last?.recent??[]).map(name=>rides.find(r=>r.id===name)?.id??cars.findIndex(c=>c[0]===name))
      .filter(k=>k!==-1&&!(typeof k==='number'&&locked(k)))
    const car=typeof recent[0]==='number'?recent[0]:saved<0||locked(saved)&&!saveScope?2:saved
    const ride:Ride|undefined=recent.length?typeof recent[0]==='string'?recent[0]:undefined:rides.find(r=>r.id===read(()=>localStorage.getItem(rideKey)))?.id
    return {car,colour:colours.slice(0,unlocked).findIndex(c=>c.id===paints[factory[car][0]])+1,ride,nick:savedNick(),weather:weather[0]}
  }
  function depart(auto=false){
    if(went||here==='wait')return
    if(here==='garage'){root.querySelector<HTMLButtonElement>(':scope>.go')?.click();return}
    if(here==='place'){
      // The last visit keeps everything as it was, season included.
      if(panels[open].id==='last'){goOn(auto);return}
      if(open===own&&!choice){
        // Nothing to start at yet: ask for the address, unless nobody is choosing.
        if(!auto)root.querySelector<HTMLButtonElement>('.open .starts .find')?.click()
        return
      }
      const panel=panels[open]
      read(()=>localStorage.setItem(placeKey,panel.id))
      read(()=>sessionStorage.setItem('zp-solo','0'))
      settleServer()
      if(open===own)keepOwn()
      settlePlace(highlighted())
    }
    const pick=keptPick()
    went=auto?'auto':'go'
    wait()
    if(!auto)telemetry?.lobby('go')
    settleReady(pick)
  }
  // The loading share on a «Поїхали» outside the garage, as on the garage button.
  const meters:{tell:()=>void}[]=[]
  function progress(go:HTMLButtonElement){
    const load=element(go,'small'),percent=loading.querySelector('.loadTrack span')
    load.ariaHidden='true'
    const tell=()=>{load.textContent='ready' in loading.dataset?tr('Місто готове'):tr('Завантаження')+' '+(percent?.textContent??'')}
    const meter=new MutationObserver(tell)
    if(percent)meter.observe(percent,{childList:true,characterData:true,subtree:true})
    meter.observe(loading,{attributeFilter:['data-ready']})
    tell()
    meters.push({tell})
  }

  // The city is ready before the player pressed: go in with the choices so far, as the
  // city used to open by itself. Somebody busy choosing gets a short countdown with a
  // way to stay instead, and «Залишитися» keeps the lobby for the rest of the visit.
  // A first visit always sees the steps: its «Поїхали» lights up with «Місто готове»,
  // and the lobby goes in by itself only after 30 seconds without any interaction.
  const busyFor=5000,idleFor=30000,countFrom=3
  // A saved visit, a previous game or a kept lobby choice means the player has been here.
  // Read once, when the lobby opens: choosing a place writes zp-lobby-place during this visit.
  const cameBack=!!(last||read(()=>localStorage.getItem('zp-played'))||read(()=>localStorage.getItem(placeKey))||
    read(()=>localStorage.getItem(rideKey))||read(()=>playerStore.getItem(chosenCarKey)))
  const returning=()=>cameBack||!!last
  let touched=performance.now(),autoTimer=0,counting=0,note:HTMLElement|undefined,left=0,say:(n:number)=>void=()=>{}
  const typing=()=>{
    const a=document.activeElement
    return a instanceof HTMLInputElement||a instanceof HTMLTextAreaElement||a instanceof HTMLSelectElement||!!root.querySelector('dialog[open]')||
      !!document.querySelector('dialog[open]')||[...document.querySelectorAll<HTMLElement>('#lobby .servers')].some(l=>!l.hidden)
  }
  function stopAuto(){clearTimeout(autoTimer);clearInterval(counting);autoTimer=counting=0;note?.remove();note=undefined}
  function consider(){
    if(!cityReady||went||stayed||here==='wait'||!root.isConnected)return
    if(!returning())root.classList.add('cityReady')
    if(document.hidden)return
    clearTimeout(autoTimer);autoTimer=0
    const idle=performance.now()-touched
    if(!returning()){
      // Still choosing, or not idle long enough yet: look again once the idle time is up.
      if(typing()||idle<idleFor){
        if(note){note.remove();note=undefined;clearInterval(counting);counting=0}
        autoTimer=window.setTimeout(consider,typing()?1000:idleFor-idle+50)
        return
      }
      if(!note)showCount()
      return
    }
    if(typing()||idle<busyFor){if(!note)showCount()}
    else if(!note)autoEnter()
  }
  function autoEnter(){
    stopAuto()
    if(went||stayed||here==='wait')return
    if(here==='garage'){
      const pick=garagePick?.()
      if(!pick)return
      garageBegin(true)
      return
    }
    depart(true)
  }
  function showCount(){
    left=countFrom
    note=element(root,'div','autoEnter')
    note.setAttribute('role','status')
    const text=element(note,'span')
    const stay=button(note,'stay',tr('Залишитися'),()=>{stayed=true;stopAuto()})
    const draw=()=>{text.textContent=tr('Заходимо через')+' '+left+'…'}
    say=draw
    draw()
    counting=window.setInterval(()=>{
      if(document.hidden)return
      // Still typing or choosing in a dialog: hold the count.
      if(typing()){left=countFrom;draw();return}
      left--
      if(left>0)return draw()
      autoEnter()
    },1000)
    void stay
  }
  const touch=(e:Event)=>{
    // Returning players keep the former rule: only presses, keys and input count.
    if(returning()&&!['pointerdown','keydown','input','focusin'].includes(e.type))return
    touched=performance.now()
    if(!returning()){
      // A first visit that does anything starts its idle time again, countdown included.
      // Keep «Залишитися» until its click, or pressing it would never keep the lobby.
      const onStay=e.target instanceof Element&&!!e.target.closest('#lobby .autoEnter .stay')
      if(note&&!onStay){note.remove();note=undefined;clearInterval(counting);counting=0}
      if(cityReady&&!note)consider()
      return
    }
    // Busy again during the count: back to the full count, keeping the same note and its button.
    if(note&&!typing()){left=countFrom;say(left)}
    if(cityReady&&!note)consider()
  }
  for(const type of ['pointerdown','pointermove','keydown','input','wheel','touchmove'])window.addEventListener(type,touch,{capture:true,passive:true})
  root.addEventListener('focusin',e=>{if(e.target instanceof HTMLInputElement)touch(e)},true)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)consider()})
  telemetry?.lobbyExit(()=>({lobby_step:here,lobby_go:went==='go'?'1':'0',lobby_ready:cityReady?'1':'0',lobby_auto:went==='auto'?'1':'0',lobby_who:returning()?'back':'new'}))

  // The usual loading screen comes back, over the chosen place.
  const overAvenue=()=>panels[open].id==='april'||open===own&&choice?.kind==='map'
  function wait(){
    phase('wait')
    root.onkeydown=null
    if(!overAvenue())root.style.backgroundImage=`url(${scene(panels[open])})`
    tips()
  }
  function leave(riding:boolean){
    root.remove()
    delete loading.dataset.lobby
    delete loading.dataset.ready
    return overAvenue()&&!riding
  }
  // Back from Google or Facebook: finish signing in now, not when the city has loaded.
  configurePlayerAccount(()=>({nickname:savedNick(),car:read(()=>playerStore.getItem(chosenCarKey))??''}))
  const waiting=read(()=>sessionStorage.getItem(startKey))
  const again=waiting?read(()=>JSON.parse(waiting) as {open:number;start:Start}):undefined
  read(()=>sessionStorage.removeItem(startKey))
  if(again?.start.last&&last)goOn()
  else if(again&&panels[again.open]){
    open=again.open
    choice=again.start.map?{kind:'map'}:again.start.own?.choice??(again.start.own?{kind:'home'}:choice)
    settlePlace(again.start)
    sky(again.start)
  }else choosePlace()
  telemetry?.lobby('open')
  return lobby
}

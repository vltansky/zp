import {mapChanges} from './mapChanges.ts'
import {Gesture,type Move} from './gesture.ts'
import {afoot} from './pastimes/solid.ts'
import {homePicker} from './homePicker.ts'
import {homeDestination} from './homePosition.ts'
import {savedHome} from './homeSave.ts'
import {trolleyDoors} from './takenBus.ts'
import {ridersIn} from './riders.ts'
import {offerSharing} from './shareGame.ts'
import {installGame} from './installGame.ts'
import {androidDownload} from './androidApp.ts'
import {configurePlayerAccount,openPlayerAccount} from './accountEntry.ts'
import {accountsEnabled,chosenCarKey,hostedAccounts,playerStore,saveScope} from './playerSave.ts'
import {fireworkPlace} from './newYear/fireworkPlace.ts'
import {english,placeName,switchLanguage,tr,type Language} from './i18n.ts'
import {StoneGame,stoneTarget,releaseAngle} from './skippingStone.ts'
import {KeyboardDrive} from './keyboardDrive.ts'
import {steadyChase,saveSteadyChase} from './speedView.ts'
import type {Role} from './roleBadge.ts'
import {hud,markRole,type Hud} from './cityHud.ts'
import {icon,button,pedals,pedalLayout,slidePedal} from './controlIcons.ts'
import type {PerspectiveCamera} from 'three'
import {Photo} from './photo.ts'
import {tramStopState,type Tram,type Trams} from './trams.ts'
import {boardRef,type Service} from './busNetwork.ts'
import {driveRoute,routeChoices} from './routeChoice.ts'
import {tours,type Ride} from './rides.ts'
import {canRideTram,leaveTram,nearestTramStop,rideTram,takeTram} from './tramDrive.ts'
import {ring} from './tramBell.ts'
import {boardable,boardPlayer,leaveService} from './passenger.ts'
import {carIndex,selectCar} from './carChoice.ts'
import {locked,watchVip,vipNote} from './vipCars.ts'
import {setCoat} from './carCoat.ts'
import {colourRow} from './colourRow.ts'
import {activeTransport,shortcut,carLabel,chooserKey,speedReadout,transports} from './transport.ts'
import {honk} from './roadside.ts'
import {bestTime,finishLine} from './bestTime.ts'
import {atFinish,descent,descentFrom,duration} from './itinerary.ts'
import {audioGestures} from './audioGestures.ts'
import type {citySound} from './citySound.ts'
import type {Vehicle} from './soundScene.ts'
import {gameClock} from './gameClock.ts'
import {clusters} from './canopyClusters.ts'
import type {Motorist,Traffic} from './traffic.ts'
import {radio,sound} from './radio.ts'
import {radioWheel} from './radioWheel.ts'
import * as ownStations from './radioOwn.ts'
import {crossesIron} from './cabinSound.ts'
import type {engineSound} from './engineSound.ts'
import {gauge} from './nitro.ts'
import {nitroSound} from './nitroSound.ts'
import {connectMenu,menu} from './menu.ts'
import {damArrival} from './damba.ts'
import {walkGuide,polyakWalk} from './polyakWalk.ts'
import {second,square} from './blockLayout.ts'
import captures from '../qa/cameras.json'
import {convoy} from './together.ts'
import {Atlas,type Sight} from './map.ts'
import {coastSwings} from './swing.ts'
import {Overlook,type MapTravel} from './overlook.ts'
import type {MapPerson} from './mapPeople.ts'
import {addressPanel,travel as arriveAt} from './addressPanel.ts'
import {driftBrake,Thumb,keyDrive,sprint,touchMode} from './joystick.ts'
import {touchGuard} from './touchGuard.ts'
import {saveSplitPedals,savedSplitPedals,saveSteering,savedSteering,steering,steeringScale} from './steeringSensitivity.ts'
import {raining,slippery} from './wetness.ts'
import type {craftPlay} from './craftPlay.ts'
import type {ridePlay} from './ridePlay.ts'
import {cabin,inCabin} from './cabinView.ts'
import {GamepadInput,connectedPad,padMode,topLayer,withPad,type PadFrame} from './gamepad.ts'
import {dismiss,focusMenuStep,padMenu} from './padMenu.ts'
import {navigation as roadGuide,metres,type Turn} from './navigation.ts'
import {deckTremor} from './deckTremor.ts'
import {swimSound} from './swimSound.ts'
import {crashHaptics,deckHaptics,savedHaptics,saveHaptics} from './haptics.ts'
import {impacts} from './impact.ts'
import {telemetry} from './telemetry.ts'
import {drivingPrompt,hintMode,keyHints} from './keyHints.ts'
import {bindings,escapeAction,forecasts,gestures,links,lookScale,presets,savedLook,saveLook,seasons,sensitivity,tabs,winterNames,winterPresets,type Tab} from './pauseMenu.ts'
import {cityDay} from './cityDay/mode.ts'
import {keepSpot,leaveFair,openFair,season,switchSeason,winter,type Season} from './season.ts'
import {cityDistrict} from './cityDistrict.ts'
import {clamp,distance} from './planar.ts'
import type {Operator} from './games/types.ts'
import {fullscreenLabel,fullscreenSupported,platform,shortcutHint,toggleFullscreen} from './fullscreen.ts'
import type {Player} from './motion.ts'
import {byFigure,leaveCoin} from './coins.ts'
import {byOtaman,isCossack,rite} from './cossackRite.ts'
import {poweredBy} from './poweredBy.ts'
import {nameField,savedNick,saveStart} from './playerProfile.ts'
import {welcome} from './welcome.ts'
import {arrivalSpawn} from './arrivalSpawn.ts'
import {arrivalSetup} from './arrivalSetup.ts'
import {firstTrip,itinerary,type Places} from './firstTrip.ts'
import {coach} from './lesson.ts'
import {arrivalSpot} from './arrivalSpot.ts'
import {headOff} from './headOff.ts'
import {shawarmaKiosks} from './kioskTypes.ts'
import {cafeSeats,nearestSeat} from './cafeSeats.ts'
import {clink} from './clink.ts'
import {hudText} from './hudText.ts'
import type {cafeDrink} from './cafeDrink.ts'
import {noSmoking,type Smoking} from './smoking.ts'
import type {Deed,Pastimes} from './pastimes/index.ts'
import {ranking,type Score} from './playerScore.ts'
import {ownScore,scoreCells,scoreColumns} from './scoreboard.ts'
import type {Atmosphere} from './light.ts'
import type {Place,Point} from './types.ts'
type View={arrival?:boolean;id:string;x:number;z:number;yaw:number;pitch:number;fov:number;source:string;credit:string}
const photos=new Map((captures as View[]).map(v=>[v.id,v]))
// Only explicitly framed stops start at eye level. Other photos are
// optional comparisons and must not change the regular chase camera.
export function arrivalView(p:Place){
  const photo=photos.get(p.id)
  return photo?.arrival&&photo.x===p.p[0]&&photo.z===p.p[1]?photo:undefined
}
const homeViews:[string,Pick<View,'x'|'z'|'yaw'|'pitch'|'fov'>][]=[
  [tr('Арка з плющем'),photos.get('home')!],
  [tr('Ворота'),{x:0,z:-105.04,yaw:-.768,pitch:.105,fov:68}],
  [tr('Подвір’я'),{x:-24,z:-123.5,yaw:.85,pitch:.105,fov:62}],
  [tr('Кіоск'),{x:-6,z:-194,yaw:2.84,pitch:.025,fov:54}],
  [tr('Лоза'),{x:-.13,z:-153.11,yaw:-.22,pitch:.053,fov:49}],
  [tr('Бордові двері'),{x:-6.225,z:-136.76,yaw:2.237,pitch:-.025,fov:55}],
  [tr('Подвір’я будинку 4А'),{x:-58.92,z:-154.76,yaw:2.25,pitch:.36,fov:51}],
  [tr('Під’їзд № 2'),second],[tr('Вежі'),square],[tr('Дамба'),damArrival]
]
const el=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
const finalStop=tr('Кінець маршруту · E — назад до посадки')
// Seconds of throttle against an obstacle before the way out is named.
const pinnedHint=2.5
// Metres per second at which a phone offers the way out: a walking pace.
const stepOut=1.5
const plain=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;')
// Turn icons are drawn to the right. The left turn is the same one mirrored.
const signs:Record<Turn,[string,string]>={ahead:['up',''],right:['turn',''],left:['turn','scaleX(-1)'],back:['uturn','']}
// «Маршрутка 93», or the bare word where the line has no number.
const serviceName=(s:Service)=>(s.trolley||s.trolleybus?tr('Тролейбус'):s.coach?tr('Автобус'):tr('Маршрутка'))+(boardRef(s)?' '+boardRef(s):'')
const tramName=(ref?:string)=>tr('Трамвай')+(ref?' '+ref:'')
const clock=(hour:number)=>String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.round(hour%1*60)).padStart(2,'0')
type CafeDrink=ReturnType<typeof cafeDrink>
export class Controls{
  readonly pebble=new StoneGame()
  private canSkip=false
  // Snowballs, the ball and other small things to do on foot.
  pastimes?:Pastimes
  onCityJoin?:()=>void
  // The server this player is on, for an invitation. Unset in solo and tabs.
  city?:number
  // True once the browser has dropped the WebGL context. Only a reload recovers.
  pictureLost?:()=>boolean
  // Nobody has touched the game for minutes, so the time is not played.
  away?:()=>boolean
  fireworkStarter?:(name:string)=>string
  onFireworksClock?:(now:number)=>void
  onFireworks?:(event:unknown,mine:boolean,tabs?:boolean)=>void
  onFireworksWait?:(until:number)=>void
  onFireworksDismiss?:()=>boolean
  private deed?:Deed
  private readonly shown=hudText(el)
  nick=savedNick()
  onNick?:()=>void
  setNick=(name:string,refused=false)=>{
    this.nick=name
    if(refused)this.toast(tr('У ніку є лайка чи образа. Оберіть інший.'),5000)
    for(const field of document.querySelectorAll<HTMLInputElement>('#ui input.nick'))field.value=name
    this.onNick?.()
  }
  private roomView={...hud('solo'),names:[] as string[],roles:undefined as ReadonlyMap<string,Role>|undefined,scores:undefined as ReadonlyMap<string,Score>|undefined,away:undefined as ReadonlySet<string>|undefined}
  get roomSize(){return this.roomView.names.length}
  set room(view:Hud & {names:string[],roles?:ReadonlyMap<string,Role>,scores?:ReadonlyMap<string,Score>,away?:ReadonlySet<string>}){
    this.roomView={roles:undefined,scores:undefined,away:undefined,...view}
    if(!el('roomList').hidden)this.renderRoom()
  }
  // The phone's online count opens the same list as Tab.
  showRoom(){
    el('roomList').hidden=false
    this.renderRoom()
  }
  private renderRoom(){
    const {status,tone,names,name,roles,away}=this.roomView
    // Alone, the list still shows the player's own results.
    const me=names.length?name:this.nick||tr('Ви'),scores=new Map(this.roomView.scores).set(me,ownScore())
    const title=el('roomTitle')
    title.textContent=!names.length&&this.nick?status+' · '+this.nick:status
    title.dataset.tone=tone
    const list=el('roomNames'),scroll=list.scrollTop
    const head=document.createElement('li')
    head.className='head'
    head.setAttribute('aria-hidden','true')
    head.append(document.createElement('span'),...scoreColumns().map(([kind,title])=>{
      const cell=document.createElement('span')
      cell.className=kind
      cell.textContent=title
      return cell
    }))
    list.replaceChildren(head,...ranking(names.length?names:[me],scores).map(player=>{
      const row=document.createElement('li')
      const label=document.createElement('bdi')
      label.textContent=player
      markRole(label,roles?.get(player))
      const who=document.createElement('span')
      who.append(label)
      if(player===me){
        row.className='self'
        if(me!==tr('Ви')){
          const self=document.createElement('small')
          self.textContent=tr('Ви')
          who.append(self)
        }
      }else if(away?.has(player)){
        const left=document.createElement('small')
        left.className='away'
        left.textContent=tr('Відійшов')
        who.append(left)
      }
      row.append(who,...scoreCells(scores.get(player)))
      return row
    }))
    list.scrollTop=scroll
  }
  keys=new Set<string>()
  private timing=new KeyboardDrive()
  // A key and several fingers can hold the same action. A stale release
  // must only affect its own press, including after a focus change.
  private held=new Map<string|number,string>()
  private stickRadius=0
  private readStickRadius(){return this.stickRadius=el('base').offsetWidth/2}
  private press(source:string|number,code:string){
    if(typeof source==='number')el(code).classList.add('pressed')
    this.held.set(source,code)
    this.keys.add(code)
  }
  // Pointer capture dies with the starter HUD. Keep the held inputs until
  // the original fingers lift, even if their last position misses the new HUD.
  receiveDrive(thumb:Thumb,held:Map<number,string>,keys:Set<string>,timing:KeyboardDrive){
    this.timing=timing
    for(const code of keys)this.press(code,code)
    const pending=new Set(held.keys())
    if(thumb.id!==undefined)pending.add(thumb.id)
    if(!pending.size)return
    for(const [id,code] of held)this.press(id,code)
    this.thumb=thumb;this.stick()
    this.readStickRadius()
    const controller=new AbortController(),{signal}=controller
    const end=(e:PointerEvent)=>{
      if(!pending.delete(e.pointerId))return
      this.lift(e.pointerId)
      if(this.thumb.up(e.pointerId))this.stick()
      if(!pending.size)controller.abort()
    }
    window.addEventListener('pointermove',e=>{
      if(pending.has(e.pointerId)&&this.thumb.move(e.pointerId,e.clientX,e.clientY,this.stickRadius||this.readStickRadius()))this.stick()
    },{signal})
    window.addEventListener('pointerup',end,{signal})
    window.addEventListener('pointercancel',end,{signal})
    window.addEventListener('blur',()=>controller.abort(),{signal})
  }
  private keyDown(e:KeyboardEvent){
    // A repeat after focus loss or a chat edit must not start movement.
    if(e.repeat)return
    if(!this.touch&&this.player.drive)this.timing.change(this.keys,e,true)
    this.press(e.code,e.code)
  }
  private lift(source:string|number){
    const code=this.held.get(source)
    if(!code)return
    this.held.delete(source)
    for(const active of this.held.values())if(active===code)return
    if(typeof source==='number')el(code).classList.remove('pressed')
    this.keys.delete(code)
  }
  atlas:Atlas
  memoryTap?:(point:Point)=>void
  overlook:Overlook
  photo:Photo
  player:Player
  sky:Atmosphere
  paused=false
  // A mini-game that has taken the controls, such as the port crane.
  operator?:Operator
  openGames?:()=>void
  // The diary of places found in the city.
  openFinds?:()=>void
  /** The big map with the discoveries, at one of them if named. */
  mapFinds?:(id?:string)=>void
  invite?:(p:Point)=>void
  arrive?:(p:Point,label:string,then:()=>void)=>void
  // The page with the history of a place on the map.
  story?:(id:string)=>void
  // With `wait` the player only takes the start line, and `begin` runs the clock.
  race?:(route:{id:string;from:Point;to:Point;drive:boolean;title:string;wait?:boolean})=>void
  begin?:(route:{id:string;to:Point;drive:boolean;title:string})=>void
  // Someone nearby with a task.
  talk?:{readonly offer:string|undefined;readonly card?:{note:string;title:string;go:string};use():void}
  // The door in front of a walker, or something to touch behind it.
  door?:{readonly offer:string|undefined;use():void}
  poplarFluff=true
  fluff?:{canIgnite(p:Player):boolean;ignite(p:Player):boolean}
  private lightFluff=false
  traffic=new URLSearchParams(location.search).get('traffic')!=='off'
  dragging=false
  steady=steadyChase()
  touch=touchMode(location.search,matchMedia('(pointer:coarse)').matches,navigator.maxTouchPoints,matchMedia('(hover:hover)').matches)
  thumb=new Thumb(savedSteering(),savedSplitPedals())
  look?:{id:number;at:Point;edge?:number}
  private lastLocation=''
  drink?:CafeDrink
  smoke?:Smoking
  // Other players seated at the same or the next table, from multiplayer.
  spinCarousel?:(name:string)=>void
  company:()=>string[]=()=>[]
  toastTogether?:()=>boolean
  crew?:{
    available:()=>boolean
    share:(point:Point)=>boolean
    offered:(take?:boolean)=>{name:string;point:Point}|undefined
  }
  private convoy=convoy()
  private findPeer=(id:string)=>this.others().find(o=>o.peer===id)
  // Other players anywhere in the city, from multiplayer.
  others:()=>readonly MapPerson[]=()=>[]
  private stopNames?:Map<number,string>
  private stopName(id:number){
    if(!this.stopNames){
      this.stopNames=new Map()
      for(const item of this.atlas.city.items)if(item.type==='bus_stop'&&item.node&&item.name)this.stopNames.set(item.node,item.name)
    }
    return this.stopNames.get(id)??([1747507055,4282998690].includes(id)?tr('Філармонія'):tr('Без назви'))
  }
  private sipHeld=false
  lookDelay=0
  private pad=new GamepadInput()
  private gamepad!:(dt:number)=>PadFrame
  welcome!:()=>void
  openArrivalSetup!:(onDone?:()=>void)=>void
  takeCar!:(index:number,coat:number)=>void
  setWeather!:(id:string,hour?:number)=>void
  /** The start picked in the lobby. False when it is not possible here or not yet. */
  startRide!:(ride:Ride)=>Promise<boolean>
  arrivalOpen=()=>false
  arriving=()=>false
  // The first drive starts at once and teaches on the way.
  firstRide!:()=>void
  private mapHint=true
  private installation:ReturnType<typeof installGame>
  private coach!:ReturnType<typeof coach>
  private padUsed=false
  prepareFlight!:()=>Promise<void>
  private trip!:ReturnType<typeof firstTrip>
  private hungry(){
    const p=this.player,stop=this.trip.current()
    return stop?.action==='eat'&&!p.drive&&!p.trip&&!p.craft?.active&&!p.seat&&Math.hypot(p.x-stop.p[0],p.z-stop.p[1])<8
  }
  private gps:ReturnType<typeof roadGuide>
  private hits=impacts()
  private recoverHintUntil=0
  private gripping=true
  private haptics=savedHaptics()
  private feel!:(strength:number)=>void
  private deck!:ReturnType<typeof deckTremor>
  private pulse!:(dt:number)=>void
  sensitivity=savedLook()
  last=0;clearToast=0
  ambience?:Awaited<ReturnType<typeof citySound>>
  private clock=gameClock()
  private showHour=()=>{}
  onHorn?:()=>void
  routeFleet?:()=>Trams|undefined
  orderTram?:(x:number,z:number)=>void
  // Seats in the vehicles of other players, from multiplayer.
  rides?:ReturnType<typeof ridePlay>
  vessels?:ReturnType<typeof craftPlay>
  audio?:AudioContext
  engine?:ReturnType<typeof engineSound>
  whoosh?:ReturnType<typeof nitroSound>
  private radio!:ReturnType<typeof radio>
  constructor(player:Player,sky:Atmosphere,jump:(p:Place,view?:Pick<View,'yaw'|'pitch'|'fov'>)=>void,resize:()=>void,arrival:Place,models:string[],camera:PerspectiveCamera,flow:Traffic,navigation?:MapTravel,prefetch?:(x:number,z:number)=>Promise<unknown>|undefined){
    this.player=player;this.sky=sky
    this.gps=roadGuide(player.world)
    document.body.classList.toggle('touchUi',this.touch)
    const os=platform(navigator,this.touch),hint=shortcutHint(os),fullKeys=hint&&hint.split(' · ').map(k=>'<kbd>'+k+'</kbd>').join(' · ')
    el('ui').innerHTML=`
    <div id="stick" class="touch" aria-hidden="true"><div id="base"><div id="knob"></div></div></div>
    <section id="roomList" hidden aria-labelledby="roomTitle"><strong id="roomTitle" role="status"></strong><ul id="roomNames"></ul></section>
    <div id="place"><div id="name"></div><div id="addr"></div></div>
    <div id="bar"><button id="requestHud" title="${tr('Запросити зміни')}${this.touch?'':' (I)'}">${icon('pencil')}<span>${tr('Запросити зміни')}</span><kbd>I</kbd></button><button id="menuBtn" title="${tr('Меню')}" aria-label="${tr('Меню')}">${icon('menu')}<kbd>Esc</kbd></button></div>
    <button id="gamesBtn" class="touch" title="${tr('Перегони й завдання')}" aria-label="${tr('Перегони й завдання')}">${icon('star')}</button><button id="find" class="touch" title="${tr('Пошук адреси (/)')}" aria-label="${tr('Пошук адреси (/)')}">${icon('search')}</button>
    <div id="action"><button id="ride" hidden></button><button id="sit" hidden></button><button id="alternate" hidden></button><button id="sip" hidden></button><button id="cheer" hidden></button><button id="puff" hidden></button><button id="stub" hidden></button><button id="viewSeat" hidden aria-label="${tr('Вид із салону')}" title="${tr('Вид із салону')}">${icon('camera')}</button><button id="horn" aria-label="${tr('Сигнал (G)')}" title="${tr('Сигнал (G)')}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9h5l6-5v16l-6-5H3zM17 9q3 3 0 6m3-9q5 6 0 12"/></svg></button><button id="transport" title="${tr('Транспорт (V)')}" aria-label="${tr('Вибір транспорту (V)')}" aria-haspopup="dialog">${icon('swap')}<span>${tr('Транспорт')}</span><kbd>V</kbd></button><button id="mode"></button></div>
    <div id="speed" hidden><svg aria-hidden="true" viewBox="0 0 160 128"><path pathLength="100" d="M18.8 113.9A70 70 0 1 1 141.2 113.9"/><path id="dial" pathLength="100" d="M18.8 113.9A70 70 0 1 1 141.2 113.9"/><g id="nitro"><path pathLength="100" d="M29.3 108.1A58 58 0 1 1 130.7 108.1"/><path class="left" pathLength="100" d="M29.3 108.1A58 58 0 1 1 130.7 108.1"/></g></svg><b id="kmh">0</b><small>${tr('км/год')}</small><div><span id="gear" title="${tr('Передача')}">N</span><span id="boost"></span></div></div>
    <div id="news"></div>
    <button id="radar" title="${tr('Мапа місць (Shift+M)')}" aria-label="${tr('Відкрити мапу міста')}"><canvas id="mini"></canvas><span id="north">${tr('Пн')}</span><kbd>M</kbd></button>
    <div id="hint"></div>
    <button id="goal" title="${tr('Прибрати позначку')}" hidden></button><div id="stoneScore" hidden></div><div id="toast" role="status" hidden></div>
    <div id="chooser" role="dialog" aria-label="${tr('Вибір транспорту')}" hidden><div class="cards"></div><div class="colours"></div><p><kbd>1</kbd>–<kbd>9</kbd> <kbd>0</kbd> ${tr('або')} <kbd>←</kbd><kbd>→</kbd> <kbd>Enter</kbd> ${tr('Вибрати')} <kbd>C</kbd> ${tr('Наступний колір')} <kbd>Esc</kbd> ${tr('Закрити')}</p></div>
    <div id="pad" class="touch">${button('KeyQ','rear',tr('Вид назад'))}${button('cigarette','cigarette',tr('Затяжка'))}<button id="myCar" aria-label="${tr('Сісти в авто')}">${icon('car')}<span>${tr('Авто')}</span></button>${button('Space','jump',tr('Стрибок'))}${pedals()}</div>
    <dialog id="places" aria-label="${tr('Мапа міста')}"><div id="mapSide"><canvas id="atlas"></canvas>
    <div id="zoom"><button id="layer">${tr('Супутник')}</button>${button('minus','minus',tr('Віддалити'))}${button('plus','plus',tr('Наблизити'))}${button('fit','full',tr('Усе місто'))}</div></div>
    <aside><header><select id="mapGroup" aria-label="${tr('Категорія місць')}"><option value="main">${tr('Основні місця')}</option><option value="culture">${tr('Пам’ятки й розваги')}</option><option value="food">${tr('Кафе та їжа')}</option><option value="market">${tr('Ринки')}</option><option value="finds">${tr('Цікаві місця')}</option><option value="activities">${tr('Чим зайнятися')}</option></select><button aria-label="${tr('Закрити мапу')}" class="close">${icon('close')}</button></header>
    <button id="fireworkMap">✴ ${fireworkPlace.name}</button>
    <div id="list"></div><div id="detail"><strong id="address"></strong><p id="note"></p><div id="creditRow"><a id="reference" target="_blank" rel="noopener noreferrer"></a></div><button id="tell" hidden>${icon('history')}${tr('Історія місця')}</button><div class="row"><button id="mark">${tr('Позначити')}</button><button id="pose" title="${tr('Стати на місце зйомки')}" aria-label="${tr('Ракурс знімка')}">${icon('camera')} ${tr('Ракурс')}</button><button id="go">${tr('Перейти')}</button></div><button id="homeMap">${icon('homeScreen')}${tr('Це мій дім')}</button><button id="meetHere" hidden></button><button id="followPeer" hidden>${tr('Слідувати за гравцем')}</button><button id="sharePin" hidden>${tr('Поділитися точкою')}</button><button id="takePin" hidden></button><button id="walkRoute" hidden></button><button id="timedRoute" hidden></button></div></aside></dialog>
    <dialog id="settings" class="pause" aria-label="${tr('Меню')}"><button id="menuBack">${icon('back')}${tr('Меню')}</button><nav class="rail"><h2><span id="menuPlace"></span><output id="menuClock"></output></h2>
    <button id="resume">${icon('play')}${tr('Продовжити')}<kbd>Esc</kbd></button>
    <div class="quickActions" role="group" aria-label="${tr('Швидкі дії')}">
      <button id="gamesMenu" title="${tr('Перегони й завдання')}" aria-label="${tr('Перегони й завдання')}">${icon('star')}<span>${tr('Перегони')}</span><kbd>J</kbd></button>
      <button id="quickPhoto" title="${tr('Фоторежим')}" aria-label="${tr('Фоторежим')}">${icon('camera')}<span>${tr('Фото')}</span><kbd>P</kbd></button>
      <button id="quickTransport" title="${tr('Змінити транспорт')}" aria-label="${tr('Змінити транспорт')}" aria-haspopup="dialog">${icon('swap')}<span>${tr('Транспорт')}</span><kbd>V</kbd></button>
    </div>
    <div role="tablist" aria-label="${tr('Розділи меню')}" aria-orientation="vertical">${tabs.map(t=>'<button role="tab" id="tab-'+t.id+'" data-tab="'+t.id+'" aria-label="'+t.label+'" aria-controls="pane-'+t.id+'">'+icon(t.icon)+'<span>'+t.label+'</span></button>').join('')}</div>
    <div class="extras">${accountsEnabled?`<button id="accountMenu" aria-haspopup="dialog">${tr('Обліковий запис')}</button>`:''}<button id="chatMenu" hidden>${icon('chat')}<span>${tr('Чат і гравці')}</span></button>
    <button id="requestBtn">${icon('pencil')}<span>${tr('Запросити зміни')}</span><kbd>I</kbd></button><button id="installMenu" hidden aria-label="${tr('Встановити гру')}" title="${tr('Встановити гру')}" aria-haspopup="dialog">${icon('install')}<span>${tr('Встановити гру')}</span></button></div>
    <footer class="links">${androidDownload()}${links.filter(l=>!('about' in l)).map(l=>`<a href="${l.href}"${'highlighted' in l?' class="highlighted"':''} target="_blank" rel="noopener">${icon(l.icon)}${l.label}</a>`).join('')}<span class="credit">${poweredBy}</span></footer></nav>
    <div class="panes">
    <section role="tabpanel" id="pane-world" aria-labelledby="tab-world"><h3>${tr('Сезон, погода й час')}</h3>
    <div class="worldTop"><div class="clockPick"><output id="weatherClock"></output><input id="hour" type="time" aria-label="${tr('Точний час')}"></div>
    <div class="chips" id="seasons">${seasons.map(([id,pic,name])=>'<button data-season="'+id+'" aria-pressed="'+(id===season)+'">'+icon(pic)+name+'</button>').join('')}</div></div>
    <input id="time" type="range" aria-label="${tr('Час доби')}" min="0" max="23.983333333333334" step="any" value="${sky.hour}">
    <div class="chips" id="presets">${(winter?winterPresets:presets).map(([name,h])=>'<button data-hour="'+h+'">'+name+' <small>'+clock(h)+'</small></button>').join('')}</div>
    <div class="chips" id="forecasts" role="group" aria-label="${tr('Погода й атмосфера')}">${forecasts.map(([id,pic,name])=>[id,...(winter&&winterNames[id]||[pic,name])]).map(([id,pic,name])=>'<button data-weather="'+id+'" aria-pressed="false">'+icon(pic)+name+'</button>').join('')}</div>
    <select id="weather" hidden aria-label="${tr('Погода')}">${forecasts.map(([id,,name])=>'<option value="'+id+'">'+name+'</option>').join('')}</select></section>
    <section role="tabpanel" id="pane-places" aria-labelledby="tab-places"><h3>${tr('Місця')}</h3>
    <div class="actions"><button id="openMap">${icon('map')}${tr('Мапа міста')}<kbd>Shift+M</kbd></button><button id="openSearch">${icon('search')}${tr('Пошук адреси')}<kbd>/</kbd></button><button id="openFair">${icon('tent')}${cityDay?tr('Піти з ярмарку'):tr('Ярмарок на День міста')}</button><button id="openFinds">${icon('eye')}${tr('Цікаві місця')}</button><button id="goHome">${icon('walk')}${tr('Додому')}</button><button id="firstTrip">${icon('star')}${tr('Мій маршрут')}</button><button id="tour">${icon('play')}${tr('Автопроліт містом')}</button></div>
    <h4>${tr('Перейти до місця')}</h4><div class="grid" id="travel"></div>
    <h4>${tr('Швидкі ракурси')}</h4><div class="grid" id="views"></div></section>
    <section role="tabpanel" id="pane-transport" aria-labelledby="tab-transport"><h3>${tr('Транспорт і камера')}</h3>
    <div class="actions"><button id="modeMenu"></button><button id="chooseMenu">${icon('swap')}${tr('Змінити транспорт')}<kbd>V</kbd></button><button id="photo">${icon('camera')}${tr('Фоторежим')}<kbd>P</kbd></button>${this.touch?'<button id="lightUp">'+icon('cigarette')+tr('Закурити')+'</button><button id="waveMenu">'+tr('Помахати')+'</button><button id="danceMenu">'+tr('Станцювати гопак')+'</button>':''}</div>
    <h4>${tr('Авто')}</h4>
    <label>${tr('Модель')}<select id="model"></select></label>
    <div class="colours"></div>
    <label>${tr('Вид із салону')} <kbd>Z</kbd><input type="checkbox" id="cabinSeat"></label>
    <button id="recover">${tr('Повернути авто на дорогу')} <kbd>X</kbd></button>
    <h4>${tr('Місто')}</h4>
    <label>${tr('Дорожній рух і перехожі')}<input type="checkbox" id="traffic"></label>
    <h4>${tr('Радіо')}</h4>
    <label>${tr('Станція')}<select id="station"></select></label>
    <button id="music"><span id="radioStatus" aria-live="polite"></span></button></section>
    <section role="tabpanel" id="pane-controls" aria-labelledby="tab-controls"><h3>${tr('Керування')}</h3>
    <p><b>${tr('Разом у місті.')}</b> ${tr('На мапі виберіть гравця, щоб їхати чи летіти за ним. У транспорті й за столиком можна поділитися точкою. Натисніть «Будьмо!» з різницею до 3 секунд, щоб обом долили напої.')}</p>
    <div class="gestures touch">${gestures.map(([pic,what,how])=>'<p>'+icon(pic)+'<b>'+what+'</b>'+how+'</p>').join('')}</div>
    <div class="keymap">${bindings.map(([group,keys])=>'<dl><dt class="group">'+group+'</dt>'+keys.map(([k,what])=>'<dt>'+what+'</dt><dd>'+k.split(' · ').map(x=>'<kbd>'+x+'</kbd>').join(' ')+'</dd>').join('')+'</dl>').join('')}</div></section>
    <section role="tabpanel" id="pane-settings" aria-labelledby="tab-settings"><h3>${tr('Налаштування')}</h3>
    <details id="homeScreen" hidden></details>
    <label>${tr('Нік у грі')}<input class="nick" id="nickname" maxlength="20" placeholder="${tr('Гість')}" autocomplete="off"></label>
    <label>Мова · Language<select id="language"><option value="uk" lang="uk"${english?'':' selected'}>Українська</option><option value="en" lang="en"${english?' selected':''}>English</option></select></label>
    <label id="serverOption" hidden>${tr('Сервер')}<button id="cityServer" type="button" aria-haspopup="dialog"></button></label>
    <h4>${tr('Графіка')}</h4>
    <label>${tr('Якість і тіні')}<select id="quality"><option>${tr('Низька')}</option><option selected>${tr('Середня')}</option><option>${tr('Висока')}</option></select></label>
    ${this.touch?'':'<label>'+tr('Стабільна камера за авто')+'<input type="checkbox" id="steadyChase"></label>'}
    <label${winter?' hidden':''}>${tr('Тополиний пух')}<input id="poplarFluff" type="checkbox" checked></label>
    <label id="streetOption">${tr('Завжди показувати назву вулиці')}<input id="keepStreet" type="checkbox"></label>
    <label id="hudOption">${tr('Повний інтерфейс')}<input id="fullHud" type="checkbox"></label>
    ${this.touch?'<label id="screenChatOption">'+tr('Чат на екрані')+'<input id="screenChat" type="checkbox" checked></label>':''}
    <label id="fullOption">${tr('Повноекранний режим')}<button id="full" aria-label="${fullscreenLabel(os)}">${icon('full')}${fullKeys}</button></label>
    <h4>${tr('Звук')}</h4>
    <label>${tr('Звук гри')}<span id="soundSlot"></span></label>
    <label>${tr('Музика й радіо')}<input type="checkbox" id="musicSound" checked></label>
    <label>${tr('Звук двигуна')}<input type="checkbox" id="sound" checked></label>
    <label>${tr('Звуки міста')}<input type="checkbox" id="citySound" checked></label>
    <label hidden>${tr('Голоси гравців поруч')}<input type="checkbox" id="voiceListen"></label>
    <h4>${tr('Чутливість')}</h4>
    <label>${tr('Чутливість')} ${this.touch?tr('огляду'):tr('миші')}<input id="sensitivity" type="range" min="${sensitivity.min}" max="${sensitivity.max}" step=".1" value="${this.sensitivity}"></label>
    <label class="touch">${tr('Чутливість керма')}<input id="steering" type="range" min="${steering.min}" max="${steering.max}" step=".1" value="${this.thumb.sensitivity}"></label>
    <label class="touch">${tr('Окремі кнопки газу й заднього ходу')}<input id="splitPedals" type="checkbox"></label>
    <label>${tr('Вібрація в заносах, при зіткненнях і на мостах')}<input type="checkbox" id="haptics"${this.haptics?' checked':''}></label>
    <h4>${tr('Про гру')}</h4>
    <div class="aboutLinks">${links.filter(l=>'about' in l).map(l=>`<a href="${l.href}" target="_blank" rel="noopener">${icon(l.icon)}${l.label}</a>`).join('')}</div>
    <small>${tr('Чат зберігається на сервері, його можуть читати автор гри й адміністратори.')} ${tr('Гравці в місті бачать час у грі, шлях, зірки й місця одне одного.')}</small>
    <small>${tr('Мапа ©')} <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">${tr('учасники OpenStreetMap')}</a> · ODbL<br>${tr('Контури гаражів ©')} <a target="_blank" rel="noopener" href="https://github.com/microsoft/GlobalMLBuildingFootprints">Microsoft</a> · ODbL<br>Streets GL · Poly Haven<br>${tr('Персонаж Сем від')} <a href="https://www.innerscene.com/tools/library/3d-parts/locomotion-collection-sam-3d-person-animated-dc23800f" target="_blank" rel="noopener">Innerscene</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a><br>${tr('Авто адаптовано для гри ·')} <a href="https://sketchfab.com/3d-models/618faa96c84b41ccab437ae32e78e327" target="_blank" rel="noopener">${tr('Самара від Broniev')}</a> · <a href="https://sketchfab.com/3d-models/90006f59fd594d2b95f1469f651491f1" target="_blank" rel="noopener">${tr('Nexia від vsevolod_smoki')}</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>${tr('ВАЗ-2107 за моделлю')} <a href="https://sketchfab.com/3d-models/old-car-vaz-2107-91270dab9d1a47c7ba7ffaaf8c8b0beb" target="_blank" rel="noopener">Arkady Gribachev</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>${tr('Розташування дерев за даними Meta та WRI')} <a href="https://registry.opendata.aws/dataforgood-fb-forests/" target="_blank" rel="noopener">CHM</a> and <a href="https://registry.opendata.aws/dataforgood-fb-forestsv2/" target="_blank" rel="noopener">CHMv2</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Source imagery © 2016 Maxar / Vantor.<br>Contains modified Copernicus Sentinel data 2016, 2021.<br>produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The Copernicus programme authorities accept no liability for use of WorldDEM-30.</small></section>
    </div>
    <button id="closeMenu" class="close touch" aria-label="${tr('Закрити меню')}">${icon('close')}</button></dialog>`
    const fluff=el<HTMLInputElement>('poplarFluff')
    try{this.poplarFluff=fluff.checked=localStorage.getItem('zp-poplar-fluff')!=='0'}catch{}
    fluff.onchange=()=>{
      this.poplarFluff=fluff.checked
      try{localStorage.setItem('zp-poplar-fluff',fluff.checked?'1':'0')}catch{}
    }
    const street=el<HTMLInputElement>('keepStreet')
    try{street.checked=localStorage.getItem('zp-keep-street')==='1'}catch{}
    document.body.classList.toggle('keepStreet',street.checked)
    street.onchange=()=>{
      document.body.classList.toggle('keepStreet',street.checked)
      try{localStorage.setItem('zp-keep-street',street.checked?'1':'0')}catch{}
    }
    const fullHud=el<HTMLInputElement>('fullHud')
    if(!this.touch){
      try{fullHud.checked=localStorage.getItem('zp-full-hud')==='1'}catch{}
      fullHud.onchange=()=>{
        document.body.classList.toggle('compactHud',!fullHud.checked)
        try{localStorage.setItem('zp-full-hud',fullHud.checked?'1':'0')}catch{}
      }
    }
    document.body.classList.toggle('compactHud',!this.touch&&!fullHud.checked)
    if(this.touch){
      const screenChat=el<HTMLInputElement>('screenChat')
      const apply=(on:boolean)=>{document.body.classList.toggle('noScreenChat',!on);screenChat.checked=on}
      let on=true
      try{on=localStorage.getItem('zp-screen-chat')!=='0'}catch{}
      apply(on)
      screenChat.onchange=()=>{
        apply(screenChat.checked)
        try{localStorage.setItem('zp-screen-chat',screenChat.checked?'1':'0')}catch{}
      }
    }
    this.hints=keyHints(el('hint'),this.touch)
    const canvas=el('game'),places=el<HTMLDialogElement>('places'),settings=el<HTMLDialogElement>('settings')
    this.photo=new Photo(camera,this,sky)
    const atlas=this.atlas=new Atlas(player.world.city,player)
    let pendingArrival:{dialog?:HTMLDialogElement}|undefined
    const cancelArrival=(dialog?:HTMLDialogElement)=>{
      if(!dialog||pendingArrival?.dialog===dialog)pendingArrival=undefined
    }
    // Keep the current view until its destination is ready. Closing that
    // view or changing destination invalidates the deferred action.
    const went=(by:string,id:string)=>{telemetry?.used('travel',by);telemetry?.used('place',id)}
    const afterDestination=(p:Point,dialog:HTMLDialogElement,action:()=>void,extra?:Promise<void>)=>{
      cancelArrival()
      const failure=()=>{
        telemetry?.fault('place')
        if(dialog===intro.dialog)intro.status(tr('Не вдалося завантажити маршрут. Спробуйте ще раз.'))
        else this.toast(tr('Не вдалося завантажити місце'))
      }
      let ready:Promise<unknown>|undefined
      try{ready=prefetch?.(...p)}catch{failure();return}
      if(extra)ready=Promise.all([ready,extra])
      if(!ready){action();return}
      const pending=pendingArrival={dialog:dialog.open?dialog:undefined}
      const settle=(complete:()=>void)=>{
        if(pendingArrival!==pending)return
        pendingArrival=undefined
        if(!pending.dialog||pending.dialog.open)complete()
      }
      void ready.then(()=>settle(action),()=>settle(failure))
    }
    const news=mapChanges(atlas,places,target=>{
      afterDestination(target,places,()=>{
        const hit={label:tr('Що нового'),detail:'',target}
        const spot=arriveAt(player,jump,hit)??arriveAt(player,jump,hit,false)
        telemetry?.used('map-news',spot?'travel':'blocked')
        if(!spot){this.toast(tr('Немає вільного місця поруч'));return}
        this.mode();atlas.goal=undefined;places.close();menu.close()
      })
    },()=>cancelArrival(places),action=>telemetry?.used('map-news',action))
    const search=addressPanel(el('ui'),[fireworkPlace,...player.world.city.places],()=>[player.x,player.z],hit=>{
      if(departure.point(hit.target,hit.label)){
        search.dialog.close()
        return
      }
      if(privateHome.select(hit))return
      if(intro.select(hit)){search.dialog.close();return}
      afterDestination(hit.target,search.dialog,()=>{
        const spot=arriveAt(player,jump,hit)
        telemetry?.used('travel',spot?'search':'search-blocked')
        search.dialog.close();menu.close()
        this.mode();atlas.goal=undefined
        this.toast(spot?hit.label:tr('Немає вільного місця поруч'))
      })
    })
    search.dialog.addEventListener('input',()=>cancelArrival(search.dialog))
    const open=(dlg:HTMLDialogElement)=>{
      cancelArrival()
      if(dlg.open){dlg.close();return}
      // The map and the search would carry the operator off the job.
      if(this.operator&&dlg!==settings)return
      if(document.pointerLockElement)document.exitPointerLock()
      this.release();this.paused=true
      document.body.classList.remove('clean')
      dlg.showModal()
      telemetry?.used('open',dlg===search.dialog?'search':dlg===places?'map':dlg===intro.dialog?'welcome':dlg===connect.dialog?'arrival':'settings')
      if(dlg===search.dialog)search.opened()
      if(dlg===places){
        void news.load()
        this.mapCompany()
        // The rows lead to the nearest things, and the player has moved since.
        if(group.value==='activities'){fillList();select(atlas.selection)}
        atlas.fit();atlas.render()
        // The selected destination may be below the fold on a deep link.
        el('list').querySelector('[aria-current="true"]')?.scrollIntoView({block:'nearest'})
      }
    }
    const privateHome=homePicker(player,search.dialog,()=>open(search.dialog))
    this.trip=firstTrip(atlas,text=>this.toast(text,3500))
    const origin=atlas.city.places[0]
    const april=atlas.city.places.find(p=>p.id==='april')??origin
    nameField(el<HTMLInputElement>('nickname'),this.nick,this.setNick)
    const ui=this
    const plan=(locations:Places,start:Point)=>{
      const booths=new Set(shawarmaKiosks.values()),near=(locations.work??locations.school)?.target??start
      const kiosk=atlas.city.items.filter(i=>i.node&&booths.has(i.node)).sort((a,b)=>distance(a.p,near)-distance(b.p,near))[0]
      const seat=cafeSeats(player.world).find(s=>s.venue==='Думка')
      const stops=itinerary(locations,kiosk?.p,seat&&[seat.x,seat.z])
      // An address can point to the middle of an impassable building.
      for(const stop of stops)if(!stop.action){
        const kerb=arrivalSpot(player.world,stop.p,false)
        if(kerb)stop.p=[kerb.x,kerb.z]
      }
      return stops
    }
    const intro=welcome(models,origin,april,{
      get nick(){return ui.nick},setNick:this.setNick,tour:()=>startTour(),
      get mode(){return player.drive?carIndex(player):'foot' as const}
    },()=>open(search.dialog),(locations,mode,from)=>{
      const flight=mode==='stork'&&!this.vessels?this.prepareFlight():undefined
      intro.status(flight?tr('Готуємо політ…'):tr('Будуємо маршрут…'))
      const pin=from==='home'&&!locations.home?savedHome():undefined
      const home=pin?{label:tr('Мій дім'),detail:'',target:pin.p}:from==='april'?{label:placeName(april.name),detail:placeName(april.current),target:april.p}:locations.home??{label:placeName(origin.name),detail:placeName(origin.current),target:origin.p}
      afterDestination(home.target,intro.dialog,()=>{
        const drive=typeof mode==='number'
        const spot=arriveAt(player,jump,home,drive)??(drive?arriveAt(player,jump,home,false):undefined)
        if(!spot){intro.status(tr('Немає вільного місця поруч. Оберіть інший старт.'));return}
        saveStart(from)
        if(drive){
          selectCar(player,model.selectedIndex=mode)
          rememberCar()
        }
        intro.dialog.close()
        this.paused=false
        this.mode()
        if(mode==='stork')wing()
        else this.toast((this.nick?this.nick+', ':'')+(drive&&!spot.drive?tr('Поруч немає дороги. Почнемо пішки'):tr('Їдьте за стрілкою · натисніть на неї, щоб завершити маршрут')),4200)
        this.trip.start(plan(locations,home.target))
        capture()
      },flight)
    })
    this.welcome=()=>{
      if(this.operator||document.body.classList.contains('gaming')){this.toast(tr('Спершу завершіть завдання'));return}
      if(settings.open)resume(false)
      intro.begin()
      open(intro.dialog)
    }
    let afterArrival:(()=>void)|undefined
    const departure=arrivalSpawn(player,p=>jump(p),()=>{open(search.dialog);return search.dialog},()=>{
      const previous=atlas.selection
      const button=el('homeMap')
      const label=button.innerHTML
      places.classList.add('pickSpawn')
      button.textContent=tr('Почати тут')
      places.addEventListener('close',()=>{
        // Browsing private starts must not replace the shareable map selection.
        places.classList.remove('pickSpawn')
        button.innerHTML=label
        select(previous)
      },{once:true})
      open(places)
      return places
    },prefetch)
    const connect=arrivalSetup(models,{
      spawn:departure.mount,
      get nick(){return ui.nick},
      get car(){return carIndex(player)},
      accountsEnabled,
      hostedAccounts,
      signedIn:!!saveScope,
      setNick:this.setNick,
      selectCar(index){
        if(player.ride||locked(index))return
        selectCar(player,model.selectedIndex=index)
        rememberCar()
        telemetry?.used('model','car-'+index)
      },
      openAccount:()=>openPlayerAccount('connect'),
    },()=>{
      const finish=afterArrival
      afterArrival=undefined
      this.paused=!!document.querySelector('dialog[open]')
      this.last=0
      if(!this.paused){
        this.mode()
        capture()
        finish?.()
      }
    })
    this.arrivalOpen=()=>connect.dialog.open
    this.openArrivalSetup=(onDone?:()=>void)=>{
      if(this.operator||document.body.classList.contains('gaming')||connect.dialog.open)return
      afterArrival=onDone
      connect.begin()
      open(connect.dialog)
    }
    el('firstTrip').onclick=this.welcome
    this.coach=coach(el('ui'),this.touch,step=>telemetry?.used('lesson',step))
    this.firstRide=()=>{if(player.drive)this.coach.start()}
    intro.dialog.addEventListener('click',e=>{if((e.target as Element).closest('button'))cancelArrival(intro.dialog)},true)
    search.dialog.addEventListener('close',intro.resetSearch)
    this.paused=menu.open
    const panes=[...settings.querySelectorAll<HTMLElement>('[role=tabpanel]')],tabList=[...settings.querySelectorAll<HTMLButtonElement>('[role=tab]')]
    let current:Tab='world'
    // An upright phone shows either the list or one section, `inside`.
    const show=(tab:Tab,inside=true)=>{
      current=tab
      settings.dataset.tab=tab
      settings.classList.toggle('inside',inside)
      for(const b of tabList){const on=b.dataset.tab===tab;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1}
      for(const pane of panes)pane.hidden=pane.id!=='pane-'+tab
      // Sections share one scroller, so each starts from its heading.
      settings.querySelector('.panes')!.scrollTop=0
    }
    show('world',false)
    const upright=matchMedia('(orientation:portrait) and (max-width:720px)')
    const singlePane=()=>this.touch&&upright.matches
    const home=()=>{show('world',false);settings.scrollTop=0}
    el('menuBack').onclick=()=>{
      const from=el('tab-'+current)
      home();from.focus()
    }
    for(const b of tabList)b.onclick=()=>{
      show(b.dataset.tab as Tab)
      if(singlePane())el('menuBack').focus()
    }
    const visible=(node:HTMLElement)=>!(node as HTMLButtonElement).disabled&&node.getClientRects().length>0
    const rowItems=(group:Element)=>[...group.querySelectorAll<HTMLElement>('button,a[href]')].filter(visible)
    const worldStep=(target:HTMLElement,dir:1|-1):HTMLElement|undefined=>{
      const presetRow=rowItems(el('presets')),forecastRow=rowItems(el('forecasts')),seasonRow=rowItems(el('seasons'))
      if(target.id==='hour'||seasonRow.includes(target))return dir>0?el('time'):undefined
      if(target.id==='time')return dir>0?presetRow[0]:el('hour')
      const pi=presetRow.indexOf(target)
      if(pi>=0)return dir>0?forecastRow[Math.min(pi,forecastRow.length-1)]:el('time')
      const fi=forecastRow.indexOf(target)
      if(fi>=0)return dir<0?presetRow[Math.min(fi,presetRow.length-1)]:undefined
      return undefined
    }
    settings.onkeydown=e=>{
      if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return
      const target=e.target as HTMLElement
      if(target.closest('input:not([type=checkbox]):not([type=range]):not([type=time]),select,textarea,[contenteditable=true]'))return
      const pane=el('pane-'+current)
      // Single-key shortcuts advertised in the pause menu work directly while paused.
      if(!e.repeat&&!(target instanceof HTMLInputElement&&target.type==='time')){
        const shortcut:Record<string,()=>void>={
          KeyJ:()=>el('gamesMenu').click(),
          KeyP:()=>el('quickPhoto').click(),
          KeyV:()=>el('quickTransport').click(),
          Slash:()=>open(search.dialog)
        }
        if(e.code in shortcut){e.preventDefault();shortcut[e.code]();return}
        if(e.code>='Digit1'&&e.code<='Digit5'){
          const picked=tabs[Number(e.code[5])-1]
          if(picked){
            e.preventDefault()
            show(picked.id,!singlePane())
            el(singlePane()?'menuBack':'tab-'+picked.id).focus()
            return
          }
        }
      }
      if(target.id==='time'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return
      if(target.id==='hour'){
        if(e.key==='ArrowLeft'&&!singlePane()){e.preventDefault();el('tab-'+current).focus();return}
        if(e.key==='ArrowRight'){const first=rowItems(el('seasons'))[0];if(first){e.preventDefault();first.focus()}return}
        if(e.key==='ArrowDown'){e.preventDefault();el('time').focus();return}
        if(e.key==='ArrowUp'){e.preventDefault();return}
        return
      }
      if(!singlePane()&&target.matches('[role=tab]')&&(e.key==='Enter'||e.key===' ')){
        e.preventDefault()
        show(target.dataset.tab as Tab)
        focusMenuStep(el('pane-'+current),1)?.scrollIntoView({block:'nearest'})
        return
      }
      const row=target.closest('.quickActions,.extras,.links,#seasons,#presets,#forecasts,.aboutLinks')
      if(e.key==='ArrowRight'){
        if(row){
          const items=rowItems(row),i=items.indexOf(target)
          if(i>=0&&i<items.length-1){e.preventDefault();items[i+1].focus();return}
        }
        if(!singlePane()&&target.closest('.rail')){
          const first=focusMenuStep(pane,1)
          if(first){e.preventDefault();first.scrollIntoView({block:'nearest'})}
        }
      }else if(e.key==='ArrowLeft'){
        if(row){
          const items=rowItems(row),i=items.indexOf(target)
          if(i>0){e.preventDefault();items[i-1].focus();return}
        }
        if(!singlePane()&&pane.contains(target)){
          e.preventDefault();el('tab-'+current).focus()
        }
      }else if(e.key==='ArrowDown'||e.key==='ArrowUp'||target.matches('[role=tab]')&&(e.key==='Home'||e.key==='End')){
        e.preventDefault()
        if(target.matches('[role=tab]')&&(e.key==='Home'||e.key==='End')){
          const end=e.key==='Home'?tabList[0]:tabList.at(-1)!
          end.focus()
          if(!singlePane())show(end.dataset.tab as Tab)
          return
        }
        const dir:1|-1=e.key==='ArrowDown'?1:-1
        if(!singlePane()&&pane.contains(target)){
          if(current==='world'){
            const jump=worldStep(target,dir)
            if(jump){jump.focus();jump.scrollIntoView({block:'nearest'})}
            return
          }
          focusMenuStep(pane,dir)?.scrollIntoView({block:'nearest'})
          return
        }
        const next=focusMenuStep(settings,dir)
        next?.scrollIntoView({block:'nearest'})
        if(next?.dataset.tab&&!singlePane())show(next.dataset.tab as Tab)
      }
    }
    // Toggle the pause menu, or switch tabs while it stays open.
    const pause=(tab?:Tab)=>{
      const switching=settings.open&&tab&&tab!==current
      privateHome.refresh()
      colour.show()
      if(tab)show(tab)
      else if(singlePane())home()
      el('menuPlace').textContent=el('name').textContent||tr('Запоріжжя')
      if(!switching)open(settings)
      if(!settings.open)return
      const focus=tab?(singlePane()?'menuBack':'tab-'+tab):'resume'
      el(focus).focus()
      if(!tab&&player.drive)this.installation?.finish()
      if(!tab)offerSharing(settings)
    }
    const resume=(lock:boolean)=>{
      cancelArrival(settings)
      settings.close()
      this.paused=menu.open||places.open||intro.dialog.open||connect.dialog.open;this.last=0
      if(lock&&!this.paused)capture()
    }
    const capture=()=>{
      // A launch that finished long after the click cannot lock. The next click on the scene will.
      if(navigator.userActivation?.isActive!==false&&!this.touch&&!this.operator&&matchMedia('(pointer:fine)').matches&&!document.pointerLockElement){
        const limited=()=>this.toast(player.drive&&!inCabin(player,false)?
          tr('Для огляду навколо авто затисніть ліву кнопку миші біля краю вікна'):tr('Огляд мишею обмежено вікном'))
        if(!canvas.requestPointerLock){limited();return}
        try{canvas.requestPointerLock()?.catch(limited)}catch{limited()}
      }
    }
    connectMenu(()=>{this.paused=false;this.last=0;capture()})
    for(const dlg of [places,settings]){
      dlg.querySelector('button.close')?.addEventListener('click',()=>dlg.close())
      dlg.onclick=e=>{if(e.target===dlg)dlg.close()}
    }
    for(const dlg of [places,settings,search.dialog,intro.dialog])
      dlg.onclose=()=>{if(!dlg.open)cancelArrival(dlg);if(dlg===places){atlas.refreshSize();atlas.hidePeople()};this.paused=!!document.querySelector('dialog[open]');this.last=0}
    const overlook=this.overlook=new Overlook(camera,player.world,()=>{
      this.paused=!!document.querySelector('dialog[open]');this.last=0
    },navigation)
    overlook.people=()=>this.others()
    // Both maps share the preference. Remove flat-map hit targets with the dots.
    // The 3D map keeps its own green position marker.
    const playerLayer=(id:string)=>button(id,'people',tr('Інші гравці на мапі'))
    el('zoom').insertAdjacentHTML('beforeend',playerLayer('mapPlayers'))
    overlook.dialog.querySelector('.overlook-zoom')!.insertAdjacentHTML('beforeend',playerLayer('overlookPlayers'))
    const mapButtons=[el('mapPlayers'),el('overlookPlayers')]
    let showPlayers=true
    try{showPlayers=localStorage.getItem('zp-map-players')!=='0'}catch{}
    const syncPlayers=()=>{
      atlas.people=showPlayers?overlook.people:undefined
      overlook.dialog.classList.toggle('hidePeers',!showPlayers)
      for(const b of mapButtons)b.setAttribute('aria-pressed',String(showPlayers))
      if(places.open)atlas.showPeople()
    }
    for(const b of mapButtons)b.onclick=()=>{
      showPlayers=!showPlayers
      syncPlayers()
      try{localStorage.setItem('zp-map-players',showPlayers?'1':'0')}catch{}
    }
    syncPlayers()
    overlook.self=()=>({name:'',x:player.x,y:player.y,z:player.z,yaw:player.yaw+player.view,drive:player.drive})
    const showOverlook=(touring=false)=>{
      cancelArrival()
      if(places.open){places.close();return}
      this.mapHint=false
      telemetry?.used('open','overlook')
      this.release();this.paused=true
      document.body.classList.remove('clean')
      if(document.pointerLockElement)document.exitPointerLock()
      overlook.enter(player.x,player.z,player.yaw,touring)
    }
    const startTour=()=>{
      if(this.operator||document.body.classList.contains('gaming')){this.toast(tr('Спершу завершіть завдання'));return}
      if(settings.open)resume(false)
      intro.dialog.close()
      showOverlook(true)
    }
    el('tour').onclick=startTour
    el('radar').onclick=el('openMap').onclick=()=>open(places)
    el('menuBtn').onclick=()=>pause()
    el('gamesBtn').onclick=()=>this.openGames?.()
    el('gamesMenu').onclick=()=>{telemetry?.used('shortcut','games');resume(false);this.openGames?.()}
    el('openFinds').onclick=()=>{
      resume(false)
      if(this.openFinds)this.openFinds()
      else this.toast(tr('Ще мить: місто завантажується'))
    }
    el('chatMenu').onclick=()=>{
      resume(false)
      const toggle=el('chatToggle')
      if(toggle.getAttribute('aria-expanded')!=='true')toggle.click()
    }
    el('find').onclick=el('openSearch').onclick=()=>open(search.dialog)
    el('resume').onclick=()=>resume(true)
    settings.oncancel=e=>{
      e.preventDefault()
      // The phone's own Back leaves a section before the menu.
      if(this.touch&&upright.matches&&settings.classList.contains('inside'))home()
      else resume(false)
    }
    // Losing pointer lock during play usually means the player pressed Esc,
    // which the browser consumes. Pause instead of leaving a free cursor.
    document.addEventListener('pointerlockchange',()=>{
      // The browser may grant a click's lock after a map or menu has opened.
      // It would then keep the cursor and every drag from that window.
      if(document.pointerLockElement&&document.querySelector('dialog[open]')){document.exitPointerLock();return}
      if(document.pointerLockElement&&this.look?.edge!==undefined){this.look=undefined;this.dragging=false}
      document.body.classList.toggle('looking',document.pointerLockElement===canvas)
      if(document.pointerLockElement||this.paused||this.photo.active||!el('chooser').hidden||document.querySelector('dialog[open],#cityChat.writing'))return
      pause()
    })
    // Arrivals leave every menu layer, including the pause menu under the map.
    const arrive=jump
    jump=(p,view)=>{cancelArrival();settings.close();arrive(p,view)}
    this.installation=installGame(el('homeScreen'),active=>{
      if(active)this.release()
      this.paused=active||!!document.querySelector('dialog[open]')
      this.last=0
    })
    // The menu offers fullscreen only where the page can take it.
    el('fullOption').hidden=!fullscreenSupported(document)
    const fullscreen=el('full').onclick=async()=>{
      try{
        await toggleFullscreen()
        telemetry?.used('fullscreen')
      }catch{this.toast(tr('У цьому вікні повноекранний режим недоступний'))}
    }
    const group=el<HTMLSelectElement>('mapGroup')
    let leader:string|undefined
    const select=(p:Place,peer?:string)=>{
      leader=peer
      el('homeMap').hidden=!!peer||p.id==='water'
      el('followPeer').hidden=!leader
      el('go').hidden=p.id==='water'||!!leader&&!!(player.world.wall(...p.p,.4)||player.world.wet(...p.p))
      cancelArrival()
      if(group.value!=='main'&&atlas.city.places.includes(p)){
        group.value='main'
        fillList()
      }
      el('fireworkMap').setAttribute('aria-pressed',String(p===fireworkPlace))
      atlas.selection=p
      ;[...el('list').children].forEach((node,i)=>node.setAttribute('aria-current',String(atlas.destinations[i].id===p.id)))
      const timed=el('timedRoute')
      timed.hidden=p.id!=='home'&&p.id!=='april'&&p.id!=='damba'
      timed.textContent=p.id==='damba'?tr('Заїзд на час · Спуск Дамбою'):tr('Пройти на час')
      const best=bestTime(p.id)
      if(best!==undefined)timed.textContent+=tr(' · рекорд ')+duration(best)
      const walk=el('walkRoute')
      walk.hidden=p.id!=='home'&&p.id!=='april'
      walk.innerHTML=icon('walk')+(p.id==='home'?tr('Від під’їзду до зупинки'):tr('Від зупинки до Правди, 6'))
      const view=photos.get(p.id)
      el('pose').hidden=el('creditRow').hidden=!view
      if(view){
        const a=el<HTMLAnchorElement>('reference')
        a.textContent=tr('Фото · ')+placeName(view.credit);a.href=view.source
      }
      // The main places have their own pins. Some of them have a story too.
      const sight=atlas.sights?.().find(s=>s.id===p.id||distance(s.p,p.p)<60&&atlas.city.places.includes(p))
      el('tell').hidden=!sight
      el('tell').onclick=()=>{if(sight)this.story?.(sight.id)}
      el('address').textContent=placeName(p.current);el('note').textContent=placeName(p.note);atlas.render()
    }
    el('fireworkMap').onclick=()=>{
      atlas.cx=fireworkPlace.p[0];atlas.cz=fireworkPlace.p[1];atlas.zoom=1.25
      select(fireworkPlace)
      el('go').focus()
    }
    function fillList(){
      atlas.group(group.value)
      const list=el('list')
      list.replaceChildren()
      atlas.destinations.forEach((p,i)=>{
        const b=document.createElement('button')
        const n=document.createElement('b'),pic=(p as Partial<Sight>).icon
        if(pic){n.className='pic';n.innerHTML=icon(pic)}else n.textContent=String(i+1)
        b.append(n,placeName(p.name))
        b.onclick=()=>{
          if(group.value!=='main'){
            atlas.cx=p.p[0];atlas.cz=p.p[1];atlas.zoom=Math.max(.55,atlas.zoom)
          }
          select(p)
        }
        list.append(b)
      })
      list.scrollTop=0
    }
    const regroup=(id?:string)=>{
      fillList()
      atlas.fit()
      select(atlas.destinations.find(p=>p.id===id)??atlas.destinations[0]??origin)
    }
    group.onchange=()=>regroup()
    this.mapFinds=id=>{
      group.value='finds'
      if(!places.open)open(places)
      regroup(id)
    }
    fillList()
    select(arrival)
    for(const p of atlas.city.places){
      const b=document.createElement('button');b.textContent=placeName(p.name)
      b.onclick=()=>{select(p);el('go').click()}
      el('travel').append(b)
    }
    el('go').onclick=()=>{
      const p=atlas.selection,view=p.id==='april'?square:p.id==='damba'?damArrival:undefined
      const target:Point=view===damArrival?[damArrival.x,damArrival.z]:p.p
      afterDestination(target,places.open?places:settings,()=>{
        if(p.id.startsWith('poi/')){
          const hit={label:placeName(p.name),detail:placeName(p.current),target:p.target}
          if(!arriveAt(player,jump,hit)&&!arriveAt(player,jump,hit,false)){
            this.toast(tr('Немає вільного місця поруч'));return
          }
        }else jump(p,view)
        went('map',p.id);this.mode();atlas.goal=undefined;places.close();menu.close()
      })
    }
    el('pose').onclick=()=>{
      const p=atlas.selection,v=photos.get(p.id)
      if(!v)return
      afterDestination([v.x,v.z],places,()=>{
        jump({...p,p:[v.x,v.z],target:[v.x+Math.sin(v.yaw),v.z-Math.cos(v.yaw)]},v)
        went('photo-view',p.id)
        this.mode();atlas.goal=undefined;places.close();menu.close()
      })
    }
    const startWalk=(timed:boolean)=>{
      const p=atlas.selection,path=p.id==='home'?polyakWalk:polyakWalk.slice().reverse()
      afterDestination(path[0],places,()=>{
        jump({...p,p:path[0],target:path[1]})
        atlas.guideWalk(path)
        telemetry?.used('route',(timed?'timed-':'walk-')+p.id)
        if(timed&&atlas.walk)atlas.timed={route:p.id,drive:false,elapsed:0}
        this.mode();places.close();menu.close()
      })
    }
    el('walkRoute').onclick=()=>startWalk(false)
    el('timedRoute').onclick=()=>{
      const p=atlas.selection
      if(p.id!=='damba'){startWalk(true);return}
      afterDestination(descent[0],places,()=>{
        jump({...p,id:'descent',p:descent[0],target:descent[1]})
        if(player.toggle('opening'))atlas.guideWalk(descent)
        else{atlas.goal=undefined;this.toast(tr('Немає місця для старту'))}
        if(atlas.walk){atlas.timed={route:p.id,drive:true,elapsed:0};telemetry?.used('route','timed-'+p.id)}
        this.mode();places.close();menu.close()
      })
    }
    // A route between two places, against the player's own best time.
    const runTo=({id,drive,title}:{id:string;drive:boolean;title:string},end:{x:number;z:number})=>{
      atlas.goal=[end.x,end.z]
      atlas.timed={route:id,drive,elapsed:0,reach:drive?14:6}
      telemetry?.used('route','timed-'+id)
      this.toast(title+tr(' · час пішов'))
    }
    // A shared start: whoever already stands there goes without being moved.
    this.begin=route=>{
      const end=arrivalSpot(player.world,route.to,route.drive)
      if(end)runTo(route,end)
    }
    this.race=({id,from,to,drive,title,wait})=>afterDestination(from,places,()=>{
      const end=arrivalSpot(player.world,to,drive),spot=end&&arriveAt(player,jump,{label:title,detail:'',target:from},drive)
      if(!end||!spot||!!spot.drive!==drive){this.toast(tr('Немає місця для старту'));return}
      if(drive)headOff(player,[end.x,end.z])
      else player.yaw=Math.atan2(end.x-player.x,player.z-end.z)
      this.mode();places.close();menu.close()
      if(wait)atlas.goal=undefined
      else runTo({id,drive,title},end)
    })
    const destination=():Point=>{
      const p=atlas.selection
      const spot=p.id.startsWith('poi/')?arrivalSpot(player.world,p.target,false):undefined
      return spot?[spot.x,spot.z]:p.p
    }
    const mark=(point:Point)=>{
      telemetry?.used('goal','set')
      atlas.goal=point
      places.close();settings.close();menu.close()
    }
    el('homeMap').onclick=()=>{
      const p=atlas.selection
      const point=p.id.startsWith('poi/')?p.target:p.p
      const [x,z]=point
      if(places.classList.contains('pickSpawn')){
        places.close()
        departure.point(point,placeName(p.current||p.name))
        return
      }
      privateHome.map({p:point,target:x===p.target[0]&&z===p.target[1]?[x,z-1]:p.target},placeName(p.current||p.name))
    }
    el('mark').onclick=()=>mark(destination())
    el('followPeer').onclick=()=>{
      if(!leader)return
      const who=this.findPeer(leader)
      if(!who){el('note').textContent=tr('Гравець уже вийшов із міста.');return}
      const point:Point=[who.x,who.z]
      this.convoy.start(leader,point)
      mark(point)
    }
    el('meetHere').onclick=()=>this.invite?.(destination())
    this.arrive=(target,label,then)=>afterDestination(target,places,()=>{
      const hit={label,detail:'',target}
      if(!arriveAt(player,jump,hit)&&!arriveAt(player,jump,hit,false)){this.toast(tr('Немає вільного місця поруч'));return}
      this.mode();atlas.goal=undefined;this.toast(label);then()
    })
    el('sharePin').onclick=()=>{
      const point=destination()
      if(this.crew?.share(point))mark(point)
      else el('note').textContent=tr('Не вдалося надіслати точку. Спробуйте ще раз.')
    }
    el('takePin').onclick=()=>{
      const pin=this.crew?.offered(true)
      if(pin)mark(pin.point)
    }
    el('goal').onclick=()=>{atlas.goal=undefined}
    el('layer').onclick=()=>{atlas.satellite=!atlas.satellite;el('layer').textContent=atlas.satellite?tr('Вулиці'):tr('Супутник');atlas.render()}
    el('fit').onclick=()=>{atlas.fit();atlas.render()}
    el('minus').onclick=()=>atlas.zoomBy(.65);el('plus').onclick=()=>atlas.zoomBy(1.6)
    atlas.map.onwheel=e=>{e.preventDefault();atlas.zoomBy(e.deltaY>0?.8:1.25,atlas.point(e))}
    let pan:Point|undefined,travel=0
    atlas.map.onpointerdown=e=>{if(!e.isPrimary)return;pan=[e.clientX,e.clientY];travel=0;atlas.map.setPointerCapture(e.pointerId)}
    atlas.map.onpointermove=e=>{
      if(!pan||!e.isPrimary)return
      const dx=e.clientX-pan[0],dy=e.clientY-pan[1];pan=[e.clientX,e.clientY];travel+=Math.hypot(dx,dy)
      atlas.cx-=dx/atlas.zoom;atlas.cz-=dy/atlas.zoom;atlas.render()
    }
    atlas.map.onpointercancel=atlas.map.onlostpointercapture=e=>{if(e.isPrimary)pan=undefined}
    atlas.map.onpointerup=e=>{
      if(!pan||!e.isPrimary)return
      pan=undefined
      if(travel>4)return
      const tap=atlas.point(e)
      // A memory can sit inside a building or on water. Navigation would snap it to a POI.
      if(this.memoryTap){this.memoryTap(tap);return}
      if(news.tap(tap))return
      const place=atlas.hit(tap)??atlas.sight(tap),caller=atlas.caller(tap),who=atlas.person(tap)
      const p:Point=who?[who.x,who.z]:tap
      if(who?.peer){
        select({id:'pin',name:who.name,current:who.name,p,target:[p[0],p[1]-12],note:tr('Стрілка вестиме за гравцем. Натисніть її, щоб зупинити супровід.')},who.peer)
        return
      }
      if(place){select(place);return}
      if(caller){
        const [x,z]=caller.p
        select({id:'pin',name:caller.who,current:caller.who,p:caller.p,target:[x,z-12],note:tr('Має для вас завдання. Позначте місце, щоб доїхати, або перейдіть одразу.')})
        return
      }
      const [l,t,r,b]=atlas.city.bounds
      const inside=p[0]>=l&&p[0]<=r&&p[1]>=t&&p[1]<=b
      if(inside&&player.craft?.active&&player.world.wet(...p)){
        select({id:'water',name:tr('На воді'),current:tr('На воді'),p,target:[p[0],p[1]-12],note:tr('Точка для навігації на воді.')})
        return
      }
      if(!inside||player.world.wall(...p,.4)||player.world.wet(...p)){
        el('homeMap').hidden=true
        el('note').textContent=tr('Виберіть вільне місце на суші. Попередня точка залишається вибраною.');return
      }
      const road=player.world.street(...p,true,true).edge?.r.name||'Точка на мапі'
      if(who){
        select({id:'pin',name:who.name,current:road,p,target:[p[0],p[1]-12],note:tr('Гравець онлайн. Точка залишається там, де ви його вибрали.')})
        return
      }
      select({id:'pin',name:road,current:road,p,target:[p[0],p[1]-12],note:tr('Вибрана точка. Погляд на північ.')})
    }
    const model=el<HTMLSelectElement>('model')
    const colour=colourRow(document.querySelectorAll<HTMLElement>('#ui .colours'),player,name=>carLabel(models[carIndex(player)]??'')+' · '+name)
    for(const name of models)model.add(new Option(carLabel(name)))
    // A saved VIP car waits for the pass. The profile keeps its name meanwhile.
    let waiting=-1
    try{
      const preferred=models.findIndex(name=>name===playerStore.getItem(chosenCarKey))
      if(locked(preferred))waiting=preferred
      else if(preferred>=0)selectCar(player,preferred)
    }catch{/* The game can still run when storage is unavailable. */}
    if(accountsEnabled){
      configurePlayerAccount(()=>({nickname:this.nick,car:models[waiting<0?carIndex(player):waiting]??''}),message=>this.toast(message,4000),this.setNick,root=>{
        departure.profile(root)
        // Account return can open directly over the city. Its nested map and
        // search pause play, so closing the last dialog must release that pause.
        root.closest('dialog')!.addEventListener('close',()=>{
          this.paused=!!document.querySelector('dialog[open]')
          this.last=0
        },{once:true})
      },()=>!this.paused&&!document.getElementById('loading')&&!document.querySelector('dialog[open]'))
      el('accountMenu').onclick=()=>openPlayerAccount('menu')
    }
    const rememberCar=()=>{
      waiting=-1
      try{playerStore.setItem(chosenCarKey,models[carIndex(player)]??'')}catch{/* Keep the chosen car for the current trip. */}
    }

    // The car and colour picked in the start lobby.
    this.takeCar=(index:number,coat:number)=>{
      if(locked(index))return
      selectCar(player,model.selectedIndex=index)
      setCoat(player,coat)
      rememberCar()
      colour.show()
    }
    model.selectedIndex=carIndex(player)
    const unlock=()=>{
      for(const [i,option] of [...model.options].entries())option.disabled=locked(i)
      if(waiting<0||locked(waiting)||player.ride||player.borrowed)return
      selectCar(player,model.selectedIndex=waiting)
      waiting=-1
      colour.show()
    }
    unlock()
    watchVip(()=>{
      if(!player.ride&&locked(carIndex(player))){
        selectCar(player,model.selectedIndex=0)
        colour.show()
      }
      unlock()
    })
    model.onchange=()=>{
      if(player.ride||locked(model.selectedIndex))model.selectedIndex=carIndex(player)
      else {
        selectCar(player,model.selectedIndex)
        rememberCar()
        telemetry?.used('model','car-'+model.selectedIndex)
      }
      colour.show()
    }
    // V chooser. The world keeps running behind it; held keys are
    // released so the car coasts, and the cards take the pointer.
    const list=transports(models),chooser=el('chooser'),cards=chooser.querySelector('.cards')!
    const shortcuts=list.map(shortcut)
    // Colours follow the cards on one path of the arrow keys.
    const swatches=colour.buttons(chooser)
    const card=(i:number)=>(cards.children[i]??swatches[i-cards.children.length]) as HTMLButtonElement
    const shut=(i:number)=>list[i].model!==undefined&&locked(list[i].model)
    const reach=()=>[...list.map((_,i)=>!shut(i)),...colour.available()?swatches.map(()=>true):[]]
    let focus=0,enabled:boolean[]=[]
    list.forEach((t,i)=>{
      const b=document.createElement('button')
      b.innerHTML='<kbd>'+shortcuts[i]+'</kbd>'+icon(t.icon)+'<b></b><small></small>'
      b.querySelector('b')!.textContent=t.name;b.querySelector('small')!.textContent=t.note
      b.onfocus=()=>{focus=i}
      b.onpointerenter=()=>{if(!b.disabled)b.focus()}
      b.onclick=()=>pick(i)
      cards.append(b)
    })
    const garage=Array.from(cards.children)
    swatches.forEach((b,i)=>{
      b.addEventListener('focus',()=>{focus=list.length+i})
      b.addEventListener('click',()=>chooser.classList.add('painting'))
    })
    this.startRide=async ride=>{
      const there=(x:number,z:number,u=0,v=-1)=>jump({...arrival,id:'transit',p:[x,z],target:[x+u,z+v]})
      if(ride==='foot'){
        if(player.drive&&!player.toggle())return false
        this.mode()
        return true
      }
      if(ride==='stork'||ride==='heli'||ride==='boat'){
        if(!this.vessels)await this.prepareFlight()
        return this.vessels!.begin(ride,there)
      }
      const fleet=this.routeFleet?.()
      if(!fleet)return false
      const away=({vehicle}:{vehicle:{x:number;z:number}})=>Math.hypot(vehicle.x-player.x,vehicle.z-player.z)
      const route=routeChoices(flow,fleet,player)[tours.indexOf(ride)].sort((a,b)=>away(a)-away(b))[0]
      if(!route)return false
      const {x,z,u,v}=route.vehicle
      there(x,z,u,v)
      driveRoute(player,fleet,route)
      this.mode();this.release();atlas.goal=undefined
      return true
    }
    let submenu=false
    const restore=()=>{
      if(!submenu)return
      cards.classList.remove('routes')
      cards.replaceChildren(...garage);submenu=false
      enabled=reach()
      card(list.findIndex(t=>t.kind==='bus')).focus()
    }
    const hide=()=>{chooser.hidden=true;restore();this.last=0;if(!this.paused)capture()}
    const choose=()=>{
      if(this.paused||this.photo.active)return
      if(player.clubAction){this.toast(player.room?tr('Спершу вийдіть надвір'):player.inClub?tr('Спершу вийдіть з ігротеки'):tr('Спустіться сходами до алеї'));return}
      if(player.trip||player.ride||player.craft?.active){this.toast(tr('Спершу вийдіть: F'));return}
      if(document.pointerLockElement)document.exitPointerLock()
      this.release();document.body.classList.remove('clean')
      const active=activeTransport(list,player)
      colour.show();chooser.classList.remove('painting')
      enabled=reach()
      list.forEach((t,i)=>{card(i).disabled=!enabled[i];card(i).querySelector('small')!.textContent=shut(i)?vipNote():t.note;card(i).setAttribute('aria-current',String(i===active))})
      chooser.hidden=false;card(active).focus()
      telemetry?.used('open','chooser')
    }
    // The river and the air are built after the first streets.
    const wing=()=>{if(this.vessels)this.vessels.wing();else this.toast(tr('Ще мить: місто завантажується'))}
    const nearest=()=>{
      hide()
      if(this.traffic&&boardable(player,flow.cars)||player.nearbyTram?.()){el('ride').click();return}
      // From anywhere else: the closest tram stop, where a tram will come.
      const stop=nearestTramStop(player)
      if(!stop)return
      if(stop.away>12)atlas.goal=stop.p
      if(this.traffic)this.orderTram?.(...stop.p)
      this.toast(tr('Трамвайна зупинка «')+placeName(stop.name)+(this.traffic?tr('». Трамвай уже їде туди'):'»'),4200)
    }
    type Option={name:string;note?:string;action:()=>void}
    const routeMenu=(options:Option[],back:()=>void)=>{
      submenu=true
      cards.classList.add('routes')
      cards.replaceChildren()
      options.push({name:tr('Повернутися'),action:back})
      enabled=options.map(()=>true)
      options.forEach(({name,note,action},i)=>{
        const b=document.createElement('button')
        b.innerHTML=(i<10?'<kbd>'+((i+1)%10)+'</kbd>':'')+'<b></b><small></small>'
        b.querySelector('b')!.textContent=name
        b.querySelector('small')!.textContent=note??''
        b.onfocus=()=>{focus=i}
        b.onclick=action
        cards.append(b)
      })
      cards.scrollTop=0;card(0).focus()
    }
    const routes=()=>{
      const fleet=this.traffic&&this.routeFleet?.()
      if(!fleet){nearest();return}
      const groups=routeChoices(flow,fleet,player)
      const names=[tr('Трамваї'),tr('Тролейбуси'),tr('Автобуси'),tr('Маршрутки')]
      const categories=()=>{
        const options:Option[]=groups.flatMap((group,i)=>group.length?[{name:names[i],note:tr('За кермо'),action:()=>{
          routeMenu(group.map(route=>({name:'№ '+route.ref,note:route.model,action:()=>{
            hide()
            const {x,z,u,v}=route.vehicle
            jump({...arrival,id:'transit',p:[x,z],target:[x+u,z+v]})
            driveRoute(player,fleet,route)
            this.mode();this.release();atlas.goal=undefined
          }})),categories)
        }}]:[])
        options.push({name:tr('Поруч'),note:tr('Посадка або виклик трамвая'),action:nearest})
        routeMenu(options,restore)
      }
      categories()
    }
    const pick=(i:number)=>{
      const t=list[i]
      if(t.kind==='bus'){telemetry?.used('chooser','bus');routes();return}
      hide()
      if(i===activeTransport(list,player))return
      if(player.swim&&t.model!==undefined){this.toast(tr('Спершу вийдіть на берег'));return}
      // Garage slots are shared with the model select. Localized labels fail the telemetry allowlist.
      if(t.model===undefined)telemetry?.used('chooser',t.kind)
      if(t.kind==='foot'){el('mode').click();return}
      if(t.kind==='stork'){wing();return}
      if(t.kind==='boat'||t.kind==='heli'){if(this.vessels)this.vessels[t.kind==='heli'?'summon':'guide']();else this.toast(tr('Ще мить: місто завантажується'));return}
      // Every model shares one collision footprint, so a swap on the road
      // keeps position, heading and speed. From foot, F finds a free lane.
      if(!player.drive)changeMode(true)
      if(player.drive){
        selectCar(player,t.model!)
        model.selectedIndex=t.model!
        rememberCar()
        telemetry?.used('chooser','car-'+model.selectedIndex)
        this.toast(t.name)
      }
    }
    const chooserInput=(code:string)=>{
      if(code==='KeyC'&&!submenu){colour.next();chooser.classList.add('painting');return}
      const c=chooserKey(code,focus,enabled,submenu?undefined:shortcuts)
      if(c?.focus!==undefined){
        if(c.focus<cards.children.length)chooser.classList.remove('painting')
        card(c.focus).focus()
      }
      if(c?.pick!==undefined)card(c.pick).click()
      else if(c?.close)hide()
    }
    chooser.onclick=e=>{if(e.target===chooser)hide()}
    el('transport').onclick=choose
    el('quickTransport').onclick=()=>{telemetry?.used('shortcut','transport');resume(false);choose()}
    el('chooseMenu').onclick=()=>{resume(false);choose()}
    const music=this.radio=radio(menu,(message,ms)=>this.toast(message,ms),ownStations)
    el('music').onclick=music.toggle
    if(this.touch)radioWheel(music,active=>{
      if(active)this.release()
      this.paused=active||!!document.querySelector('dialog[open]')
      this.last=0
    })
    const time=el<HTMLInputElement>('time'),hour=el<HTMLInputElement>('hour')
    const paint=()=>{
      sky.set()
      time.valueAsNumber=sky.hour
      if(document.activeElement!==hour)hour.value=clock(sky.hour)
      time.style.setProperty('--fill',sky.hour/+time.max*100+'%')
      el('menuClock').textContent=clock(sky.hour)
      el('weatherClock').innerHTML=icon(sky.weather!=='Clear'?'cloud':sky.light<.1?'moon':'sun')+clock(sky.hour)
      for(const b of el('forecasts').querySelectorAll<HTMLButtonElement>('button'))b.setAttribute('aria-pressed',String(b.dataset.weather===sky.weather))
    }
    this.showHour=paint
    // A manual choice restarts the running clock from the chosen minute.
    const lighting=()=>{
      sky.hour=Math.round(time.valueAsNumber*60)/60
      sky.weather=el<HTMLSelectElement>('weather').value;sky.quality=el<HTMLSelectElement>('quality').selectedIndex
      this.clock.reset()
      paint();resize()
    }
    this.setWeather=(id,hour=sky.hour)=>{
      if(id===sky.weather&&hour===sky.hour)return
      el<HTMLSelectElement>('weather').value=sky.weather=id
      sky.hour=hour
      this.clock.reset()
      paint()
    }
    for(const b of el('presets').querySelectorAll<HTMLButtonElement>('button'))b.onclick=()=>{time.valueAsNumber=Number(b.dataset.hour);lighting();telemetry?.used('hour',b.dataset.hour)}
    el('openFair').onclick=()=>{telemetry?.used('fair',cityDay?'leave':'open');if(cityDay)leaveFair({x:player.x,z:player.z,yaw:player.yaw});else openFair()}
    for(const b of el('seasons').querySelectorAll<HTMLButtonElement>('button'))b.onclick=()=>{
      telemetry?.used('season',b.dataset.season)
      switchSeason(b.dataset.season as Season,{x:player.x,z:player.z,yaw:player.yaw})
    }
    for(const b of el('forecasts').querySelectorAll<HTMLButtonElement>('button'))b.onclick=()=>{el<HTMLSelectElement>('weather').value=b.dataset.weather!;lighting();telemetry?.used('weather',b.dataset.weather)}
    el<HTMLSelectElement>('language').onchange=e=>{
      const next=(e.currentTarget as HTMLSelectElement).value as Language
      telemetry?.used('language',next)
      switchLanguage(next,()=>keepSpot({x:player.x,z:player.z,yaw:player.yaw}))
    }
    const look=el<HTMLInputElement>('sensitivity')
    look.oninput=()=>saveLook(this.sensitivity=lookScale(look.valueAsNumber))
    if(!this.touch){
      const steady=el<HTMLInputElement>('steadyChase')
      steady.checked=this.steady
      steady.onchange=()=>saveSteadyChase(this.steady=steady.checked)
    }
    const wheel=el<HTMLInputElement>('steering')
    wheel.oninput=()=>saveSteering(this.thumb.sensitivity=steeringScale(wheel.valueAsNumber))
    const split=el<HTMLInputElement>('splitPedals')
    split.checked=this.thumb.splitPedals
    pedalLayout(el('pad'),split.checked)
    split.onchange=()=>{
      this.release()
      saveSplitPedals(this.thumb.splitPedals=split.checked)
      pedalLayout(el('pad'),split.checked)
    }
    const haptics=el<HTMLInputElement>('haptics')
    haptics.onchange=()=>saveHaptics(this.haptics=haptics.checked)
    hour.oninput=()=>{
      if(!hour.value)return
      time.valueAsNumber=hour.valueAsNumber/3600000
      lighting()
    }
    hour.onblur=()=>{hour.value=clock(sky.hour)}
    for(const k of ['time','weather','quality'])el(k).oninput=lighting
    // Jobs set the weather through the same fields; only a person's own choice counts.
    el('quality').addEventListener('change',e=>{if(e.isTrusted)telemetry?.used('quality',['low','medium','high'][sky.quality??1])})
    el<HTMLSelectElement>('weather').value=sky.weather
    el<HTMLSelectElement>('quality').selectedIndex=sky.quality??1
    lighting()
    const seat=el<HTMLInputElement>('cabinSeat')
    const viewSeat=el('viewSeat')
    try{seat.checked=localStorage.getItem('zp-cabin')==='1'}catch{}
    const syncSeat=()=>{
      cabin.on=seat.checked
      viewSeat.setAttribute('aria-pressed',String(cabin.on))
    }
    syncSeat()
    seat.onchange=()=>{
      syncSeat()
      try{localStorage.setItem('zp-cabin',cabin.on?'1':'0')}catch{}
    }
    viewSeat.onclick=()=>seat.click()
    const traffic=el<HTMLInputElement>('traffic')
    traffic.checked=this.traffic
    traffic.onchange=()=>{
      if(!traffic.checked&&player.trip)el('mode').click()
      this.traffic=traffic.checked
      if(!traffic.checked)telemetry?.used('off','traffic')
    }
    const city=el<HTMLInputElement>('citySound')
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
        const ambience=await citySound(player.world,clusters,audio)
        audio=undefined
        if(token!==starting||!city.checked){ambience.close();return}
        this.ambience=ambience
        await ambience.audio.resume()
      }catch(error){
        void audio?.close()
        console.error('city sound',error)
        telemetry?.fault('sound',error)
        if(token!==starting)return
        city.checked=false
        this.ambience?.close()
        this.ambience=undefined
        this.toast(tr('Звуки міста недоступні'))
      }
    }
    city.onchange=()=>{
      gesture.abort()
      this.ambience?.close()
      this.ambience=undefined
      if(!city.checked)telemetry?.used('off','city-sound')
      starting++
      if(city.checked)void start()
    }
    // City sound is on by default. Browsers only let audio start from a
    // user gesture, so the first release or key press anywhere starts it
    // once; start() creates and resumes the context before its first await.
    const gesture=new AbortController()
    const engineBox=el<HTMLInputElement>('sound')
    // The engine is on by default too and starts from the same first gesture.
    let engineLoading=false
    const engine=()=>{
      if(!this.audio){
        try{this.audio=new AudioContext()}
        catch{engineBox.checked=false;return}// No WebAudio: a silent car, not a broken frame.
        if(!engineLoading){
          engineLoading=true
          const audio=this.audio
          void import('./engineSound.ts').then(({engineSound})=>{
            if(this.audio===audio)this.engine=engineSound(audio,player.world)
          }).catch(error=>{console.error('engine sound',error);telemetry?.fault('sound',error);engineLoading=false})
        }
      }
      if(engineBox.checked)void this.audio.resume();else void this.audio.suspend()
    }
    const first=()=>{gesture.abort();if(city.checked&&!this.ambience)void start();if(engineBox.checked)engine()}
    for(const type of audioGestures)window.addEventListener(type,first,{capture:true,signal:gesture.signal})
    engineBox.onchange=()=>{engine();if(!engineBox.checked)telemetry?.used('off','engine-sound')}
    el('horn').onclick=()=>{
      const tram=!!player.trip?.tram?.driver
      if(!player.drive&&!tram||player.ride||this.paused)return
      if(sound.muted){this.toast(tr('Звук вимкнено'));return}
      this.onHorn?.()
      ;(tram?ring():honk()).catch(()=>this.toast(tr('Сигнал недоступний')))
    }
    el('recover').onclick=()=>{
      if(!player.drive||player.ride)return
      if(settings.open)settings.close()
      telemetry?.used('recover')
      if(!player.recover()){this.toast(tr('Немає вільної смуги поруч'));return}
      if(atlas.timed)atlas.goal=undefined
      this.recoverHintUntil=0
      this.release();this.toast(tr('Авто відновлено'))
    }
    el('ride').onclick=()=>{
      if(this.paused||this.rides?.leave()||this.rides?.board()||this.vessels?.use())return
      const service=player.drive?player.borrowed?.bus?.service:undefined
      if(service?.destination&&Math.abs(player.speed)<=.1){
        trolleyDoors(service)
        this.last=0
        return
      }
      const driver=player.trip?.tram?.driver
      if(driver){
        if(player.speed>.1){this.toast(tr('Спершу зупиніть трамвай'));return}
        driver.open=!driver.open;this.last=0
        return
      }
      if(player.trip){
        const service=player.trip.car.service!
        if(service.outOfService||service.noMoreStops){this.toast(finalStop);return}
        player.trip.requested=true
        if(!this.checkExit())this.toast(tr('Вихід на наступній зупинці'))
      }else{
        const car=boardable(player,flow.cars)
        const rail=!car&&!player.byCar&&!player.nearbyCar?.()&&player.nearbyTram?.()
        if(rail&&rideTram(player,rail)){
          telemetry?.used('ride','tram')
          atlas.goal=undefined;this.release();this.mode()
          return
        }
        if(!car&&this.talk?.offer){this.talk.use();return}
        if(!car&&this.door?.offer){this.door.use();return}
        if(!car&&(player.byCar||player.nearbyCar?.()||player.nearbyTram?.())){el('mode').click();return}
        if(!car||!boardPlayer(player,car)){this.toast(tr('Підійдіть до відчинених дверей на зупинці'));return}
        telemetry?.used('ride','bus')
        atlas.goal=undefined;this.release()
      }
      this.mode()
    }
    const skipButton=el('sit')
    const finishThrow=(id:string|number)=>{
      if(this.paused||this.photo.active||this.operator){this.pebble.cancel();this.pastimes?.cancel();return}
      if(this.pastimes?.finish(id,performance.now())){this.last=0;return}
      if(this.pebble.finish(player,id,performance.now())===false)this.toast(tr('Поверніться до відкритої води'))
    }
    skipButton.onpointerdown=e=>{
      if(!this.canSkip&&!this.deed?.hold||this.paused||e.button!==0)return
      skipButton.setPointerCapture(e.pointerId)
      if(this.canSkip)this.pebble.begin(e.pointerId,performance.now())
      else this.pastimes?.begin(e.pointerId,performance.now())
    }
    skipButton.onpointerup=e=>finishThrow(e.pointerId)
    skipButton.onlostpointercapture=skipButton.onpointercancel=e=>{
      if(this.pebble.holding===e.pointerId)this.pebble.cancel()
      if(this.pastimes?.holding===e.pointerId)this.pastimes.cancel()
    }
    skipButton.onclick=e=>{
      // Pointer releases have already thrown. Keyboard activation of the
      // focused button and gamepad clicks still get a quick throw.
      if(e.detail&&(this.canSkip||this.deed?.hold))return
      if(this.paused)return
      if(player.trip?.tram?.driver){el('horn').click();return}
      if(this.wheel){el('mode').click();return}
      if(this.deed){this.pastimes?.tap(performance.now());this.last=0;return}
      if(this.lightFluff){
        if(this.poplarFluff&&this.fluff?.ignite(player)){this.lightFluff=false;el('sit').hidden=true}
        return
      }
      if(this.trip.eat(this.hungry()))return
      const d=this.drink
      if(player.seat){
        if(!player.stand()){this.toast(tr('Немає вільного місця поруч'));return}
        this.release();d?.stand();this.mode();return
      }
      const swing=player.offeredSwing()
      if(swing?.rig.guest&&this.spinCarousel){
        this.spinCarousel(swing.rig.guest)
        this.toast(tr('Ви розкрутили карусель'))
        return
      }
      if(swing&&player.sit(swing)){
        this.release();this.mode()
        if(!this.touch)this.toast(swing.rig.kind==='disc'?tr('W крутить швидше, S — в інший бік'):swing.rig.kind==='board'?tr('Для розгону тримайте W або S'):tr('W уперед, S назад. Змінюйте напрямок у крайніх точках'))
        return
      }
      if(byFigure(player)){
        const n=leaveCoin()
        this.toast(n===1?tr('Ви залишили монету'):tr('Ви залишили монету · тут уже ')+n)
        return
      }
      if(!player.craft?.active&&byOtaman(player)){
        const worn=rite()
        this.toast(worn?tr('Отаман посвятив вас у козаки! Стрій видно у фоторежимі'):tr('Ви повернули козацький стрій отаману'))
        return
      }
      const seat=player.drive||player.trip||player.swim?undefined:nearestSeat(player.world,[player.x,player.z],1.3,s=>!!player.damage?.tableDown(s.table))
      if(!seat&&this.canSkip){this.pebble.throw(player);return}
      if(!seat||!player.sit(seat)){this.toast(tr('Підійдіть до стільця на терасі кафе'));return}
      this.release();d?.sit(seat)
      telemetry?.used('cafe','sit')
      const where=seat.venue?tr('«')+placeName(seat.venue)+tr('»'):tr('Кафе')
      this.toast(where+(seat.drink==='beer'?tr(' · ось ваше пиво'):tr(' · ось ваша кава')))
      this.mode()
    }
    el('sip').onclick=()=>{
      if(this.paused||!player.cafe)return
      const result=this.drink?.sip()
      if(result==='sip')this.trip.sip(player.cafe.venue)
      if(result==='empty')this.toast(player.cafe.drink==='beer'?tr('Келих порожній · несуть ще пива'):tr('Чашка порожня · несуть ще кави та «Іній»'))
    }
    el('cheer').onclick=()=>{
      if(this.paused||!player.cafe||!this.drink?.cheer())return
      const names=this.company()
      telemetry?.used('cafe',names.length?'cheer-together':'cheer')
      if(!this.toastTogether?.())this.toast(names.length?tr('Будьмо! · ')+names.join(', '):tr('Будьмо!'))
      // The glass across the table rings only with someone sitting there.
      if(names.length)clink(this.audio,sound.muted)
    }
    el('puff').onclick=el('cigarette').onclick=()=>{
      if(this.paused||this.photo.active||this.operator||!this.smoke)return
      const why=noSmoking(player)
      if(why)this.toast(why)
      else if(this.smoke.use()&&this.smoke.stage==='light')this.toast(this.touch?tr('Закурюємо'):tr('Закурюємо · O — затяжка, тримайте O — викинути'))
      this.last=0
    }
    // A phone lights up from the menu. The round button comes with the cigarette.
    if(this.touch){
      el('lightUp').onclick=()=>{resume(false);el('cigarette').click()}
      el('waveMenu').onclick=()=>{resume(false);this.greet('wave')}
      el('danceMenu').onclick=()=>{resume(false);this.greet('dance')}
    }
    el('stub').onclick=()=>{if(!this.paused&&this.smoke?.toss())this.last=0}
    el('alternate').onclick=()=>{
      if(this.paused||this.photo.active)return
      if(this.near==='sit'&&this.deed?.alternate)this.deed.alternate.use()
      else if(this.meeting)this.greet('wave')
    }
    const changeMode=(fromGarage=false)=>{
      const wasDriving=player.drive&&!player.ride&&!player.trip
      // The player's own car, whatever else stands beside them.
      if(this.rides?.leave()||!fromGarage&&(!this.paused&&this.rides?.offered&&this.rides.offered!=='car'&&this.rides.board()||this.vessels?.use()))return
      if(player.swim){
        if(player.ashore()){
          if(atlas.timed)atlas.goal=undefined
          this.release();this.toast(tr('Ви на березі'))
        }
        this.mode()
        return
      }
      if(!fromGarage&&player.visitClub()){
        this.release();this.mode()
        if(player.inClub){telemetry?.used('club');this.toast(tr('Ігротека · спогад'))}
        return
      }
      if(player.trip?.tram?.driver){
        const refused=leaveTram(player)
        if(refused)this.toast(refused==='speed'?tr('Спершу зупиніть трамвай'):tr('Тут не вийти. Проїдьте трохи далі'))
        else{this.release();this.toast(tr('Ви вийшли з трамвая'))}
        this.mode()
        return
      }
      const tram=!fromGarage&&!player.drive&&!player.byCar&&!player.nearbyCar?.()&&player.nearbyTram?.()
      if(tram){
        takeTram(player,tram)
        telemetry?.used('ride','tram')
        atlas.goal=undefined
        this.release();this.mode()
        this.toast(this.touch?tr('Ви водій трамвая. Джойстик уперед — хід, назад — гальмо'):tr('Ви водій трамвая. W — хід, S — гальмо, E — двері, G — дзвінок'),5200)
        return
      }
      if(player.trip){
        // Some OSM relations end without a downstream stop. A return to
        // the boarding platform stays available even in a traffic jam.
        const p=player.trip.origin
        jump({...atlas.selection,id:'return',p,target:[p[0]+1,p[1]]})
        this.toast(tr('Повернення на зупинку'))
      }else if(!player.toggle(fromGarage?'garage':undefined))this.toast(tr('Щоб сісти в авто, знайдіть просторіше місце'))
      // A second toggle can restore the original mode before another frame.
      else if(atlas.walk)atlas.goal=undefined
      model.selectedIndex=carIndex(player)
      if(player.waiting&&!this.shownWaiting){
        this.shownWaiting=true
        this.toast(tr('Авто чекає тут. ')+(this.touch?tr('Кнопка «Авто» поверне вас за кермо'):tr('F або Enter біля нього — сісти, здалеку F викликає авто')),4200)
      }
      this.mode()
      if(wasDriving&&!player.drive&&!this.paused)this.installation?.finish()
    }
    el('mode').onclick=()=>changeMode()
    el('myCar').onclick=()=>{if(!this.paused){telemetry?.used('shortcut','my-car');changeMode(true)}}
    this.mode()
    for(const [name,view] of homeViews){
      const b=document.createElement('button')
      b.textContent=name
      b.onclick=()=>{
        const {x,z,yaw}=view
        const home=view===damArrival?atlas.city.places.find(p=>p.id==='damba')!:view===square?atlas.city.places.find(p=>p.id==='april')!:atlas.city.places[0]
        afterDestination([x,z],settings,()=>{
          select(home)
          jump({...home,p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},view)
          went('home-view',home.id)
          this.release();this.mode();atlas.goal=undefined
        })
      }
      el('views').append(b)
    }
    el('goHome').onclick=()=>{
      const pin=savedHome()
      if(!pin){
        afterDestination(origin.p,settings,()=>{select(origin);jump(origin);went('go-home',origin.id);this.mode();atlas.goal=undefined})
        return
      }
      const destination=homeDestination(player.world,pin,player.drive&&!player.trip)
      if(!destination){el('homeStatus').textContent=tr('Немає вільного місця поруч');return}
      const {place:home,drive}=destination
      afterDestination(home.p,settings,()=>{
        // Keep the private point out of shareable map selections and place telemetry.
        jump(home)
        if(drive)player.toggle('opening')
        this.mode();atlas.goal=undefined
      })
    }
    el('modeMenu').onclick=()=>{resume(false);el('mode').click()}
    for(const [id,name] of [['photo','photo'],['gamesBtn','games'],['gamesMenu','games'],['find','search'],
      ['openSearch','search'],['radar','map'],['openMap','map']] as const)telemetry?.expose(el(id),name)
    el('quickPhoto').onclick=el('photo').onclick=()=>{resume(false);this.photo.toggle()}
    const roomList=el('roomList'),roomNames=el('roomNames')
    window.addEventListener('wheel',e=>{
      if(roomList.hidden||e.ctrlKey)return
      e.preventDefault()
      roomNames.scrollTop+=e.deltaY*(e.deltaMode===1?20:e.deltaMode===2?roomNames.clientHeight:1)
    },{passive:false})
    window.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||overlook.active||document.getElementById('loading'))return
      if(accountsEnabled&&document.querySelector('#playerAccount[open]'))return
      // Escape closes the server list and leaves the settings under it.
      if(document.querySelector('#servers[open]'))return
      if(intro.dialog.open||connect.dialog.open){
        if(settings.open&&e.code==='Escape'){e.preventDefault();resume(false)}
        return
      }
      if(!chooser.hidden){
        if(e.code==='Tab')return
        e.preventDefault()
        if(!e.repeat||e.code.startsWith('Arrow'))chooserInput(e.code)
        return
      }
      if(this.photo.active){
        if(document.querySelector('#photoGallery[open]'))return
        if(e.code==='Escape'||e.code==='KeyP'){
          e.preventDefault()
          if(!e.repeat)this.photo.toggle()
          return
        }
        if(e.code==='KeyH'){if(!e.repeat)this.photo.bare();return}
        if(e.code==='Enter'&&e.target===document.body){el('shutter').click();return}
        if(e.code.startsWith('Arrow')&&(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement))return
        if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
        this.keyDown(e)
        return
      }
      if(e.code==='KeyM'&&!e.repeat&&!(e.target instanceof Element&&e.target.closest('input,select,textarea,[contenteditable=true]'))){
        if(e.shiftKey)open(places)
        else showOverlook()
        return
      }
      if(e.code==='KeyC'&&!places.open&&!e.repeat){pause('settings');return}
      if(e.code==='Escape'){
        const action=escapeAction({sub:places.open,pause:settings.open,title:menu.open,clean:document.body.classList.contains('clean')})
        if(action==='native')return
        e.preventDefault()
        if(e.repeat)return
        if(action==='resume')resume(false)
        else if(action==='play')el('playCity').click()
        else if(action==='show')document.body.classList.remove('clean')
        else pause()
        return
      }
      // A focused field keeps its own arrows and letters.
      const target=e.target as HTMLElement|null
      if(target?.isContentEditable||target?.matches?.('input,textarea,select'))return
      if(e.code==='KeyR'&&!e.repeat&&(!menu.open||settings.open)){music.cycle();return}
      if(e.code==='KeyN'&&!e.repeat&&(!menu.open||settings.open)){music.next();return}
      if(e.code==='KeyK'&&!e.repeat&&(!menu.open||settings.open)){pause('controls');return}
      if(e.code==='KeyU'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){void fullscreen();return}
      if(this.paused)return
      if((e.code==='Digit0'||e.code==='Numpad0')&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&this.onFireworksDismiss?.())return
      if(e.code==='Tab'){
        // Keep native focus traversal in dialogs, forms and the vehicle picker.
        if(e.shiftKey||e.isComposing||e.defaultPrevented||document.querySelector('dialog[open],#cityChat.writing')||
          target!==document.body&&target!==canvas&&!document.pointerLockElement)return
        e.preventDefault()
        if(!e.repeat&&!document.body.classList.contains('clean')){
          roomList.hidden=false
          this.renderRoom()
          roomNames.scrollTop=0
        }
        return
      }
      if(!roomList.hidden&&(e.code==='PageUp'||e.code==='PageDown')){
        e.preventDefault()
        roomNames.scrollTop+=(e.code==='PageUp'?-1:1)*roomNames.clientHeight
        return
      }
      if(e.code==='Space'&&e.target instanceof Element&&e.target.matches('button:focus-visible'))return
      if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
      if(this.operator){this.keyDown(e);return}
      if(!e.repeat){
        if(e.code==='Slash'){e.preventDefault();open(search.dialog);return}
        if(e.code==='KeyP'){this.photo.toggle();return}
        if(e.code==='KeyY'&&this.deed?.alternate){el('alternate').click();return}
        if(e.code==='KeyE'&&this.canSkip&&this.near==='sit'){
          this.pebble.begin(e.code,performance.now());return
        }
        if(e.code==='KeyE'&&this.deed?.hold&&this.near==='sit'&&this.pastimes?.begin(e.code,performance.now())){this.last=0;return}
        if(e.code==='KeyE'||e.code==='KeyY'||e.code==='KeyB'){this.act();return}
        // ⌃⌘F is the Mac's own fullscreen shortcut, not a request for the car.
        if(e.code==='KeyF'&&!e.ctrlKey&&!e.metaKey){
          if(this.rides?.offered==='car')this.rides.board()
          else el('mode').click()
          return
        }
        // Many players reach for Enter at the door of a car (#225).
        if((e.code==='Enter'||e.code==='NumpadEnter')&&(player.drive||player.byCar||player.nearbyCar?.()||player.nearbyTram?.())&&!target?.closest?.('button,a')){el('mode').click();return}
        if(e.code==='KeyO'){
          // A press takes a drag, a long one throws the cigarette away.
          clearTimeout(this.tossing)
          if(this.smoke?.lit)this.tossing=window.setTimeout(()=>el('stub').click(),650)
          el('puff').click()
          return
        }
        if(e.code==='KeyG'&&player.cafe){el('cheer').click();return}
        if(e.code==='Space'&&player.cafe){el('sip').click();return}
        if(e.code==='KeyG'&&(player.drive||player.trip?.tram?.driver))el('horn').click()
        if(e.code==='KeyG'&&this.vessels?.call())return
        // A tap waves, a longer press dances. Another press ends the dance.
        if(e.code==='KeyG'){
          if(this.gesture.move==='dance')this.gesture.stop()
          else{
            clearTimeout(this.greeting)
            this.greeting=window.setTimeout(()=>{this.greeting=0;this.greet('dance')},450)
          }
          return
        }
        if(e.code==='KeyL'){wing();return}
        if(e.code==='KeyX'&&player.drive){el('recover').click();return}
        if(e.code==='KeyV'){choose();return}
        if(e.code==='KeyZ'&&(player.drive||player.trip?.tram?.driver)){el('cabinSeat').click();return}
        if(e.code==='KeyH')document.body.classList.toggle('clean')
      }
      this.keyDown(e)
    })
    window.addEventListener('keyup',e=>{
      if(e.code==='KeyE')finishThrow(e.code)
      if(e.code==='Tab')roomList.hidden=true
      if(e.code==='KeyO')clearTimeout(this.tossing)
      if(e.code==='KeyG'&&this.greeting){clearTimeout(this.greeting);this.greeting=0;this.greet('wave')}
      if(!this.touch&&this.player.drive)this.timing.change(this.keys,e,false)
      this.lift(e.code)
    })
    // Lifting a finger outside the page, a system gesture or a hidden tab
    // must not leave the player walking or the camera held.
    window.addEventListener('blur',()=>this.release())
    window.addEventListener('touchcancel',()=>this.release())
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.release()})
    // Without pointer lock, movementX stops at the window boundary. Only
    // continue an intentional primary-button hold, never a hovering cursor.
    const edge=(e:PointerEvent)=>e.altKey||!(e.buttons&1)?0:e.clientX<8?-1:e.clientX>=innerWidth-8?1:0
    canvas.onpointerdown=e=>{
      if(this.photo.hidden&&e.pointerType!=='mouse')this.photo.bare(false)
      if(e.pointerType==='mouse'){
        if(this.photo.active){canvas.focus();return}
        if(e.button===0&&player.drive&&!inCabin(player,false)&&!this.operator&&!this.paused&&!this.look&&!document.pointerLockElement){
          // Locking the pointer releases capture and forbids setting it again.
          canvas.setPointerCapture(e.pointerId)
          this.dragging=true;this.look={id:e.pointerId,at:[e.clientX,e.clientY],edge:edge(e)}
        }
        capture()
        return
      }
      if(this.look||this.paused&&!this.photo.active)return
      this.dragging=true;this.look={id:e.pointerId,at:[e.clientX,e.clientY]};canvas.setPointerCapture(e.pointerId)
    }
    canvas.onmousemove=e=>{
      if(this.photo.active&&!(e.buttons&1))return
      if(this.paused&&!this.photo.active||e.altKey||('sourceCapabilities' in e&&(e.sourceCapabilities as {firesTouchEvents?:boolean}|null)?.firesTouchEvents))return
      this.turn(e.movementX*.0034*this.sensitivity,-e.movementY*.0034*this.sensitivity)
    }
    canvas.onpointermove=e=>{
      const look=this.look
      if(look?.id!==e.pointerId||this.paused&&!this.photo.active)return
      if(e.pointerType==='mouse'){look.edge=edge(e);return}
      this.turn((e.clientX-look.at[0])*.006*this.sensitivity,(look.at[1]-e.clientY)*.006*this.sensitivity)
      look.at=[e.clientX,e.clientY]
    }
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      if(this.look?.id===e.pointerId){this.dragging=false;this.look=undefined}
    }
    // The stick appears under the left thumb and returns to its rest place.
    const zone=el('stick'),base=el('base')
    this.stickRadius=base.offsetWidth/2
    // Clamp only the artwork. Moving the input origin makes edge taps steer before a drag.
    zone.onpointerdown=e=>{
      const r=this.stickRadius=base.offsetWidth/2,box=zone.getBoundingClientRect()
      const x=clamp(e.clientX,box.left+r+4,box.right-r),y=clamp(e.clientY,box.top+r,box.bottom-r-4)
      if(this.paused&&!this.photo.active||!this.thumb.down(e.pointerId,e.clientX,e.clientY))return
      zone.setPointerCapture(e.pointerId)
      base.style.left=x-box.left-r+'px';base.style.bottom=box.bottom-y-r+'px'
      this.stick()
    }
    zone.onpointermove=e=>{if(this.thumb.move(e.pointerId,e.clientX,e.clientY,this.stickRadius||this.readStickRadius()))this.stick()}
    zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=e=>{if(this.thumb.up(e.pointerId))this.stick()}
    for(const b of el('pad').querySelectorAll('button')){
      if(b.id==='cigarette'||b.id==='myCar')continue
      b.onpointerdown=e=>{
        b.setPointerCapture(e.pointerId);this.press(e.pointerId,b.id)
      }
      b.onpointermove=e=>{
        if(!this.player.drive||this.paused)return
        const next=slidePedal(e,this.held.get(e.pointerId))
        if(next){this.lift(e.pointerId);this.press(e.pointerId,next)}
      }
      b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>this.lift(e.pointerId)
    }
    if(this.touch)touchGuard([zone,canvas,el('pad')],()=>this.thumb.id!==undefined)
    window.addEventListener('resize',()=>{this.stickRadius=base.offsetWidth/2;if(places.open)atlas.render();this.last=0})
    // Browsers expose a pad after its first button press. Until then the
    // frame never touches the API, so play without one is unchanged.
    let pads=!!connectedPad(navigator)
    window.addEventListener('gamepadconnected',()=>{pads=true;this.toast(tr('Геймпад підключено'))})
    window.addEventListener('gamepaddisconnected',()=>{this.pad.reset();this.toast(tr('Геймпад відключено'))})
    this.feel=strength=>crashHaptics(strength,pads?connectedPad(navigator):undefined,this.touch?navigator:undefined)
    this.deck=deckTremor(this.player.world)
    const pulse=deckHaptics()
    this.pulse=dt=>pulse(this.player.tremor!,dt,pads?connectedPad(navigator):undefined,this.touch?navigator:undefined)
    this.gamepad=dt=>{
      const pad=pads?connectedPad(navigator):undefined
      if(!pad)return this.pad.poll(undefined,dt,'off',false)
      const top=topLayer([...document.querySelectorAll<HTMLDialogElement>('dialog[open]')],[settings,places,menu])
      const chat=document.querySelector<HTMLButtonElement>('#cityChat form:not([hidden]) #cancelChat')
      const mode=padMode({hidden:document.hidden,focused:document.hasFocus(),loading:!!document.getElementById('loading'),
        layer:!!top||!!chat||!chooser.hidden||this.photo.active,paused:this.paused})
      const input=this.pad.poll(pad,dt,mode,player.drive)
      for(const nav of input.nav){
        if(chat){
          if(nav==='back'||nav==='pause')chat.click()
        }else if(!chooser.hidden){
          chooserInput(nav==='confirm'?'Enter':nav==='back'||nav==='chooser'||nav==='pause'?'Escape':nav==='up'||nav==='left'?'ArrowLeft':nav==='right'||nav==='down'?'ArrowRight':'')
        }else if(top?.id==='photoGallery'||top?.id==='playerAccount'){
          if(nav==='back'||nav==='pause')top.close()
          else if(nav!=='map'&&nav!=='chooser'&&nav!=='request')padMenu(top,nav)
        }else if(this.photo.active){
          if(nav==='back'||nav==='pause')this.photo.toggle()
        }else if(top?.id==='changeRequest'){
          // A sends unless it presses another control the D-pad focused; R3 always sends, B cancels.
          const focus=document.activeElement
          const control=focus instanceof HTMLElement&&top.contains(focus)&&focus.matches('button:not(.send),select,input')
          if(nav==='request'||nav==='confirm'&&!control)top.querySelector('form')?.requestSubmit()
          else if(nav==='back'||nav==='pause')dismiss(top)
          else if(nav!=='map'&&nav!=='chooser')padMenu(top,nav)
        }else if(top===overlook.dialog&&(nav==='back'||nav==='pause')){
          overlook.close()
        }else if(top){
          const own=top===menu||top===places||top===settings
          if(nav==='map'){if(own)open(places)}
          else if(nav==='back'||nav==='pause'){if(top===menu)el('playCity').click();else if(top===settings)resume(false);else if(own)top.close();else dismiss(top)}
          else if(nav!=='chooser'&&nav!=='request')padMenu(top,nav)
        }
      }
      for(const action of input.actions){
        if(this.paused||!chooser.hidden)break
        if(this.operator&&action!=='pause')continue
        if(action==='mode')el('mode').click()
        else if(action==='chooser'){if(this.deed?.alternate)el('alternate').click();else if(this.player.cafe)el('cheer').click();else choose()}
        else if(action==='ride')this.act(true)
        else if(action==='horn')el('horn').click()
        else if(action==='smoke')el('puff').click()
        else if(action==='map')open(places)
        else if(action==='request')el('requestBtn').click()
        else pause()
      }
      return input
    }
  }
  // The driver's line where a route shows its next turn: the stop ahead, its
  // distance, and why the tram will not move.
  private tramBoard(t:Tram){
    const c=t.driver
    if(!c)return
    const {next,event}=c
    if(event){
      c.event=undefined
      this.toast(event.kind==='served'?tr('Посадку закінчено. Зачиніть двері · зупинок: ')+c.served:tr('Ви проїхали зупинку «')+placeName(event.name)+'»',3200)
    }
    if(t.door>0&&c.gas>0&&!this.doorsTold)this.toast(tr('Спершу зачиніть двері'))
    this.doorsTold=t.door>0&&c.gas>0
    const at=next&&tramStopState(next.gap)==='at',name=next?placeName(next.name)||tr('Без назви'):''
    const left=next&&!c.end&&!at?' · '+metres(Math.max(0,next.gap)):''
    this.shown.html('goal','<strong>'+(c.end?tr('Далі колія виходить за мапу'):!next?tr('Кінцева в грі'):c.cut?tr('Перешкода на колії'):at?tr('Зупинка'):tr('Далі')+left)+'</strong>'+
      (next&&!c.end?'<span style="white-space:normal">'+name+'</span>':''))
  }
  private doorsTold=false
  checkExit(){
    const p=this.player
    if(!p.trip||!p.trip.requested&&!p.trip.car.service?.terminal)return false
    const service=p.trip.car.service!
    if(service.noMoreStops||service.outOfService){
      p.trip.requested=false
      this.toast(finalStop)
      return false
    }
    if(p.trip.tram?leaveTram(p)!==undefined:!leaveService(p))return false
    this.release();this.mode();this.toast(tr('Ви вийшли на зупинці'))
    return true
  }
  private pinned=0
  private swimming=false
  private taught=false
  private paddle?:ReturnType<typeof swimSound>
  private clubAction?:string
  private shownWaiting=false
  private tossing=0
  readonly gesture=new Gesture()
  private greeting=0
  private looked=0
  private waved=-Infinity
  private meeting=false
  private greet(move:Move){
    const now=performance.now()
    if(this.paused||this.photo.active||this.operator)return
    if(move==='dance'&&this.smoke?.lit)return this.toast(tr('Із цигаркою не потанцюєш'))
    if(!this.gesture.start(move,this.player,now)){
      if(move==='dance')this.toast(tr('Зупиніться на рівному, щоб станцювати'))
      return
    }
    telemetry?.used('gesture',move)
    this.meeting=false;this.waved=now;this.last=0
    // Through their own eyes the player does not see the raised arm.
    if(move==='wave')this.toast(tr('Ви махаєте рукою'),1800)
  }
  // What the action key does now. The prompt on the screen names the same.
  private near?:'ride'|'sit'|'car'
  private wheel=false
  private hints!:ReturnType<typeof keyHints>
  // The gamepad shares the touch prompt. On the keyboard cars use F.
  private act(pad=false){
    const p=this.player
    if(this.near==='car'){if(pad)el('ride').click();return}
    if(this.near)el(this.near).click()
    else if(p.trip||p.swim||p.clubAction||p.craft?.active||pad&&p.ride)el('mode').click()
  }
  mode(){
    el('mode').innerHTML=this.player.drive?icon('walk')+tr('Вийти')+' <kbd>F</kbd>':icon('car')+tr('Сісти в авто')+' <kbd>F</kbd>'
    const tram=!!this.player.trip?.tram?.driver
    if(tram)el('mode').innerHTML=icon('walk')+tr('Вийти')+' <kbd>F</kbd>'
    else if(this.player.trip)el('mode').innerHTML=tr('Назад до посадки')+' <kbd>F</kbd>'
    const craft=this.vessels?.active
    if(craft)el('mode').innerHTML=craft==='stork'?this.player.craft!.stork.landed?icon('walk')+tr('Стати людиною')+' <kbd>E</kbd>':icon('down')+tr('Сісти')+' <kbd>E</kbd>':icon(craft)+tr('Вийти')+' <kbd>E</kbd>'
    document.body.classList.toggle('sailing',!!craft)
    this.swimming=!!this.player.swim
    if(this.swimming&&!craft)el('mode').innerHTML=icon('walk')+tr('На берег')+' <kbd>E</kbd>'
    this.clubAction=this.player.clubAction
    document.body.classList.toggle('clubAction',!!this.clubAction)
    if(this.clubAction)el('mode').innerHTML=icon('walk')+this.clubAction+' <kbd>E</kbd>'
    el('modeMenu').innerHTML=el('mode').innerHTML
    const {ride}=this.player
    if(ride&&!this.player.drive)el('mode').innerHTML=icon('walk')+tr('Вийти')+' <kbd>E</kbd>'
    el('viewSeat').hidden=!this.player.drive&&!tram
    el('recover').hidden=!this.player.drive||!!ride
    el('horn').hidden=el('recover').hidden&&!tram
    el('speed').hidden=!this.player.drive&&!tram;this.last=0
    document.body.classList.toggle('driving',this.player.drive)
    const drive=this.player.drive,photo=this.photo.active||craft==='heli'||craft==='stork'
    el('Space').hidden=(drive||craft==='boat'||this.swimming)&&!photo
    const action=(id:string,symbol:string,label:string)=>{
      const key=el(id)
      key.innerHTML=icon(symbol);key.title=label;key.setAttribute('aria-label',label)
    }
    action('Space',photo?'up':tram?'down':'jump',photo?tr('Вище'):tram?tr('Гальмо'):tr('Стрибок'))
    el('KeyQ').hidden=!photo
    el('pad').classList.toggle('pedals',drive&&!photo)
    el('FootBrake').hidden=!drive||photo
    el('Nitro').hidden=!drive||photo
    el('boost').innerHTML='<kbd>Shift</kbd> '+(tram?tr('Прискорення'):tr('Нітро'))
    this.touchExit()
    action('KeyQ',photo?'down':'rear',photo?tr('Нижче'):tr('Вид назад'))
    document.body.classList.toggle('passenger',!!this.player.trip&&!tram||!!ride)
  }
  private touchExit(){
    const p=this.player
    // On the move a phone keeps only what the thumbs need.
    if(this.touch)document.body.classList.toggle('moving',(p.drive||!!p.trip?.tram?.driver)&&Math.abs(p.speed)>stepOut)
    if(this.touch)el('mode').hidden=!p.trip&&!p.ride&&!p.craft?.active&&!p.clubAction&&!p.swim&&(!p.drive||Math.abs(p.speed)>stepOut)
    // The way back to the car stays in one place for the whole walk.
    const walking=!p.drive&&!p.trip&&!p.ride&&!p.craft?.active&&!p.swim&&!this.photo.active
    el('myCar').hidden=!walking||!!p.inClub||!!p.passage||!!p.room||!!p.roof||!!p.seat||!!this.operator
    el('myCar').classList.toggle('near',!!p.byCar)
    el('cigarette').hidden=!walking||!!p.seat||!this.smoke?.lit
  }
  // Fill the speedometer bar and the ring of the touch button.
  nitroGauge(){
    const {fill,on,low,charging}=gauge(this.player.tank)
    for(const id of ['nitro','Nitro']){
      const e=el(id)
      e.style.setProperty('--nitro',String(fill))
      // Free driving never runs out of nitro, so only a race shows what is left.
      e.classList.toggle('limited',!!this.player.tank.limited);e.classList.toggle('on',on);e.classList.toggle('low',low);e.classList.toggle('charging',charging)
    }
  }
  stick(){
    const base=el('base'),[x,y]=this.thumb.offset,held=this.thumb.id!==undefined
    el('knob').style.transform=x||y?'translate('+x+'px,'+y+'px)':''
    base.classList.toggle('held',held);base.classList.toggle('run',this.thumb.value.power>=sprint)
    if(!held)base.style.left=base.style.bottom=''
  }
  release(){
    this.pebble.cancel()
    this.pastimes?.cancel()
    el('roomList').hidden=true
    clearTimeout(this.tossing)
    clearTimeout(this.greeting);this.greeting=0
    for(const [id,key] of this.held)if(typeof id==='number')el(key).classList.remove('pressed')
    this.timing.clear()
    this.held.clear();this.keys.clear();this.dragging=false;this.look=undefined
    this.thumb.reset();this.stick()
  }
  turn(a:number,b:number){
    const p=this.player
    if(!a&&!b||this.operator)return
    if(this.photo.active){this.photo.turn(a,b);return}
    this.lookDelay=.85
    if(p.drive||p.trip||p.craft?.active)p.view=Math.atan2(Math.sin(p.view+a),Math.cos(p.view+a))
    else p.yaw+=a
    p.pitch=clamp(p.pitch+b,-1.37,1.41)
  }
  // The render loop calls this only while gameplay runs, so menus, photo
  // mode, QA and curated link views keep their hour.
  passTime(dt:number){
    const next=this.clock.tick(dt,this.sky.hour)
    if(next===undefined)return
    this.sky.hour=next
    this.showHour()
  }
  private mapCompany(){
    const pin=this.crew?.offered(),take=el('takePin')
    const share=el('sharePin'),hide=!this.crew?.available()
    if(share.hidden!==hide)share.hidden=hide
    if(take.hidden===!!pin)take.hidden=!pin
    if(pin)this.shown.text('takePin',tr('Прийняти точку · ')+pin.name+' · '+metres(distance([this.player.x,this.player.z],pin.point)))
  }
  toast(s:string,ms=2400){
    clearTimeout(this.clearToast);el('toast').textContent=s;el('toast').hidden=false
    this.clearToast=window.setTimeout(()=>{el('toast').hidden=true},ms)
  }
  frame(dt:number,now:number,cars:Motorist[]=[],trams:readonly Vehicle[]=[]){
    const p=this.player,atlas=this.atlas
    const has=(key:string)=>Number(this.keys.has(key))
    if(el<HTMLDialogElement>('places').open){atlas.showPeople(now);this.mapCompany()}
    if(this.paused&&!this.photo.active&&this.thumb.id!==undefined)this.release()
    const pad=this.gamepad(dt)
    const keys=keyDrive(this.keys,!this.photo.active&&!this.operator),driving=p.drive&&!this.photo.active&&!this.operator
    const {f,s,fast}=withPad(driving?this.thumb.drive(keys,this.keys.has('Nitro'),p.speed,p.sport,p.side,this.keys):this.thumb.walk(keys),pad.drive)
    const keyboard=driving&&!this.paused&&!this.touch&&this.thumb.id===undefined&&
      !pad.drive.f&&!pad.drive.s&&!pad.drive.fast&&!pad.brake
    if(!keyboard)this.timing.clear()
    // Shift, pad A or the nitro button request nitro. The rim
    // of the touch stick only runs on foot, so a full thumb never boosts.
    this.padUsed||=!!(pad.drive.f||pad.drive.s)
    if(this.coach.active)this.coach.frame(dt,{drive:p.drive&&!p.ride&&!p.trip&&!p.craft?.active,speed:p.speed,steer:s},{
      covered:this.paused||this.photo.active||this.overlook.active||!!this.operator||!el('chooser').hidden||
        document.body.classList.contains('gaming')||document.body.classList.contains('clean'),
      pad:this.padUsed,keys:this.keys,split:this.thumb.splitPedals})
    const boost=p.drive&&!this.paused&&!!(has('ShiftLeft')||has('ShiftRight')||has('Nitro')||pad.drive.fast)
    p.updateGhost(now,driving&&!this.paused&&!!(f||s||boost||has('Space')||pad.brake))
    if(this.mapHint&&driving&&!this.paused&&!this.overlook.active&&!this.touch&&
      !document.getElementById('loading')&&el('toast').hidden){
      this.mapHint=false
      this.toast(tr('Натисніть M і виберіть на мапі, куди переміститися'),10000)
    }
    // Inside a car or bus the street stays audible through the cabin.
    const audible=!this.paused&&!sound.muted
    const startX=p.x,startZ=p.z
    if(this.operator&&!this.paused){
      this.operator({f,s,lift:dt>0?clamp(pad.look[1]/(1.6*dt),-1,1):0,act:!!has('Space')||pad.brake,keys:this.keys})
    }else if(!this.paused&&!this.photo.active){
      if((atlas.walk||atlas.timed)&&(p.trip||p.drive!==(atlas.timed?.drive??false)))atlas.goal=undefined
      if(this.look?.edge&&p.drive&&!p.rear&&!inCabin(p,false)&&!document.pointerLockElement)
        this.turn(this.look.edge*2.6*dt*this.sensitivity,0)
      this.turn(...pad.look)
      this.lookDelay=Math.max(0,this.lookDelay-dt)
      if((p.drive||p.trip?.tram?.driver||p.craft?.active)&&!this.dragging&&!this.lookDelay&&Math.abs(p.speed)>.4){
        const follow=1-Math.exp(-dt*4)
        p.view*=1-follow
        p.pitch+=(-.035-p.pitch)*follow
      }
      p.rear=p.drive&&(!!has('KeyQ')||pad.rear)
      // Any step gets up from the table. Pad A sips like Space.
      if(p.cafe&&(f||s))el('sit').click()
      if(p.cafe&&pad.brake&&!this.sipHeld)el('sip').click()
      this.sipHeld=pad.brake
      if(p.craft?.active)p.lift=clamp(has('Space')+Number(pad.brake)-Math.max(has('KeyQ'),has('ShiftLeft'),has('ShiftRight'))+pad.lift,-1,1)
      const wet=slippery(this.sky.weather)
      const move=(step:number,gas:number,turn:number,sprint:boolean,brake:boolean)=>{
        if(p.tick(step,gas,turn,sprint,brake,wet)==='rescued'){
          if(atlas.timed)atlas.goal=undefined
          this.release()
          this.toast(tr('Авто затонуло. Вас повернуто на берег'))
          return false
        }
        // Settle on the first active movement tick inside the finish. The
        // slower HUD refresh can run during pause or after a second rolls over.
        if(atlas.timed&&atlas.goal){
          atlas.timed.elapsed+=step
          const {reach}=atlas.timed
          if(reach?distance([p.x,p.z],atlas.goal)<reach:atFinish(p.x,p.z,atlas.goal,atlas.timed.drive)){
            this.toast(finishLine(atlas.timed.route,atlas.timed.elapsed))
            telemetry?.used('route','finished-'+atlas.timed.route)
            atlas.goal=undefined;this.last=0
          }
        }
      }
      if(keyboard)this.timing.frame(p,this.keys,now,dt,move)
      else{
        const n=Math.ceil(dt*100)
        for(let i=0;i<n;i++){
          const brake=!!has('Space')||pad.brake||driving&&driftBrake(this.keys,p.speed,s)
          if(move(dt/n,f,s,p.drive?boost:fast,brake)===false)break
        }
      }
      if((telemetry||this.installation)&&(f||(!p.drive&&s))&&!p.ride&&!p.trip&&!p.craft?.active&&!document.hidden){
        const moved=Math.hypot(p.x-startX,p.z-startZ)
        telemetry?.move('city',p.drive?'drive':'walk',moved)
        if(p.drive)this.installation?.moved(moved)
      }
      p.swing?.rig.draw()
      coastSwings(dt)
    }
    // Pushing against something without moving: name the way out once.
    const pinned=p.drive&&!!f&&!this.paused&&Math.hypot(p.x-startX,p.z-startZ)<.002
    if(pinned)this.pinned+=dt
    else if(Math.abs(p.speed)>3)this.pinned=0
    if(pinned&&this.pinned>=pinnedHint&&this.pinned-dt<pinnedHint)
      this.toast(this.touch?tr('Застрягли? У меню є «Повернути авто на дорогу»'):tr('Застрягли? Натисніть X, і авто повернеться на дорогу'),4200)
    const swim=p.swim
    if(swim?.floating&&!this.taught){
      this.taught=true
      telemetry?.used('ride','swim')
      this.toast(this.touch?tr('Джойстик — плисти, до краю — кролем. Виходьте на берег де завгодно'):tr('WASD — плисти, Shift — кролем. Виходьте на берег де завгодно'),4800)
    }
    if(swim&&swim.held>=2.5&&swim.held-dt<2.5)
      this.toast(this.touch?tr('Тут не вилізти. Пливіть уздовж або натисніть кнопку з людиною'):tr('Тут не вилізти. Пливіть уздовж або натисніть E'),4200)
    const hit=this.hits(p.impact)
    if(!p.drive||p.ride)this.recoverHintUntil=0
    else if(hit&&hit.strength>=6)this.recoverHintUntil=now+8000
    if(hit&&this.haptics)this.feel(hit.strength)
    const slip=Math.abs(p.side)/Math.max(5,p.speed)
    if(!driving||slip<.055)this.gripping=true
    else if(this.gripping&&slip>.14&&p.speed>9&&p.skid>.35&&!p.impactDelay){
      this.gripping=false
      if(this.touch&&this.haptics&&!this.paused&&navigator.userActivation?.hasBeenActive!==false){
        try{navigator.vibrate?.(14)}catch{/* Vibration can be disabled by the host. */}
      }
    }
    this.engine?.frame({desktop:!this.touch,outside:!inCabin(p,false),model:p.model,impact:p.impact,scrape:p.scrape,speed:p.speed,gear:p.gear,throttle:p.braking?0:Math.abs(f),shifting:p.shiftTime>0,downshift:p.downshift,side:p.side,skid:p.skid,
      grade:p.grade,acceleration:p.acceleration,braking:p.braking,handbrake:p.handbrake,steer:p.steer,wheelbase:p.wheelbase,pose:p,
      distance:p.roadContact.distance,iron:p.drive&&p.roadContact.surface==='asphalt'&&crossesIron(p.world,startX,startZ,p.x,p.z),
      surface:p.roadContact.surface,joints:p.roadContact.joints,wheelImpact:Math.max(0,-p.roadContact.kick),wet:raining(this.sky.weather),
      drive:p.drive,audible:!this.paused&&!this.photo.active&&!sound.muted},dt)
    this.whoosh??=p.tank.active?nitroSound():undefined
    this.whoosh?.frame(p.drive?p.tank.boost:0,p.tank.active&&p.drive,!this.paused&&!this.photo.active&&!sound.muted,!this.touch)
    if(this.photo.active){
      this.ambience?.frame(p,[],this.sky.hour,false,false)
      this.photo.frame(p,dt,f,s,fast);return
    }
    if(!this.paused){
      p.tremor=this.deck(p,cars,trams,Math.hypot(p.x-startX,p.z-startZ),dt)
      if(this.haptics)this.pulse(dt)
    }
    // The HUD runs at 9 Hz. Sample movement before its throttle so short
    // runs, blocked steps and stair landings keep their actual timing.
    this.vessels?.hear()
    if(p.swim&&this.audio)this.paddle??=swimSound(this.audio)
    this.paddle?.(p,Math.hypot(p.x-startX,p.z-startZ),audible)
    this.ambience?.walk(p,audible&&!p.craft?.active&&!p.swim?Math.hypot(p.x-startX,p.z-startZ):0,dt)
    if(now-this.last<110&&this.last)return
    if(this.clubAction!==p.clubAction||this.swimming!==!!p.swim)this.mode()
    this.last=now
    this.ambience?.frame(p,this.traffic?[...cars,...trams]:[],this.sky.hour,raining(this.sky.weather),
      audible,!this.touch&&p.drive)
    this.radio.frame(p,{hour:this.sky.hour,weather:this.sky.weather,paused:this.paused})
    const ride=el('ride'),car=p.trip?.car??boardable(p,cars),free=p.nearbyCar?.(),tram=p.trip?.tram
    const rail=!car&&!p.byCar&&!free?p.nearbyTram?.():undefined
    const boarding=rail&&canRideTram(p,rail)
    // An open door offers a seat first. Fingers get a second button for the wheel.
    const wheel=this.wheel=this.touch&&!p.trip&&(!!car&&!!free?.body.bus||!!boarding)
    const bell=this.touch&&!!tram?.driver
    ride.hidden=!car&&!boarding
    if(boarding)this.shown.html('ride',tramName(rail.line?.ref)+' <kbd>E</kbd>'+(!this.touch?' '+tr('За кермо')+' <kbd>F</kbd>':''))
    if(car){
      const service=car.service!
      const action=p.trip?p.trip.requested?tr('Вихід замовлено'):tr('Вийти'):serviceName(service)
      ride.hidden=!!p.trip&&(service.outOfService||!!service.noMoreStops)
      if(tram?.driver){ride.hidden=p.speed>.1;this.shown.html('ride',(tram.driver?.open?tr('Зачинити двері'):tr('Відчинити двері'))+' <kbd>E</kbd>')}
      else this.shown.html('ride',ride.hidden?'':action+' <kbd>E</kbd>'+(free?.body.bus&&!this.touch?' '+tr('За кермо')+' <kbd>F</kbd>':''))
    }
    const offer=this.vessels?.offer
    const lift=this.rides?.prompt
    const said=lift?.label??offer??(car||boarding?undefined:this.talk?.offer??this.door?.offer)
    const own=!said&&!car&&!boarding&&(p.byCar||!!free||!!rail)
    const bus=(free?free.body:p.borrowed)?.bus
    const carKey=own||lift?.kind==='car'
    // A place with a story is a card with one button. Everything else is a line.
    const card=said&&said===this.talk?.offer?this.talk.card:undefined
    if(card){ride.hidden=false;this.shown.html('ride','<span class="what"><small>'+plain(card.note)+'</small><b>'+plain(card.title)+'</b></span><span class="go"><kbd>E</kbd>'+card.go+'</span>')}
    else if(said||own){ride.hidden=false;this.shown.html('ride',(said??(rail?tr('За кермо')+' · '+tramName(rail.line?.ref):bus?tr('За кермо')+' · '+serviceName(bus.service!):tr('Сісти в авто')))+' <kbd>'+(carKey?'F':'E')+'</kbd>')}
    const electric=p.drive?p.borrowed?.bus?.service:undefined
    const stop=electric?.destination
    // Another offer on the same key goes first, except at a stop.
    if(stop&&(stop.at||stop.open||ride.hidden)&&Math.abs(p.speed)<=.1){
      ride.hidden=false
      this.shown.html('ride',(stop.open?tr('Зачинити двері'):tr('Відчинити двері'))+' <kbd>E</kbd>')
    }
    this.vessels?.hud()
    // A jump, a car or a bus leaves the table without the sit button.
    if(!p.seat&&this.drink?.seat)this.drink.stand()
    const seat=p.drive||p.trip||p.roof||p.swim?undefined:p.seat??p.offeredSwing()??nearestSeat(p.world,[p.x,p.z],1.3,s=>!!p.damage?.tableDown(s.table))
    const stone=!p.seat&&!p.craft?.active&&byFigure(p)
    const host=!p.seat&&!stone&&!p.craft?.active&&byOtaman(p)
    const hungry=this.hungry()
    // Riding, talking and sitting keep priority over lighting a patch underfoot.
    this.lightFluff=this.poplarFluff&&!seat&&!stone&&!host&&!hungry&&ride.hidden&&!p.clubAction&&!!this.fluff?.canIgnite(p)
    const game=this.pebble,holding=game.holding!==undefined
    const idle=!seat&&!stone&&!host&&!hungry&&!wheel&&ride.hidden&&!this.lightFluff
    const found=idle&&!holding&&!this.photo.active&&!this.operator?this.pastimes?.look(p):undefined
    const skip=this.canSkip=idle&&!found?.first&&!game.airborne&&(holding||!!stoneTarget(p))
    const deed=this.deed=skip?undefined:found,charging=this.pastimes?.holding!==undefined
    if(holding&&!skip)game.cancel()
    if(!deed)this.pastimes?.cancel()
    const score=el('stoneScore')
    const note=deed?.score||charging,showScore=skip||game.airborne||game.result>0||!!note
    if(score.hidden===showScore)score.hidden=!showScore
    if(showScore){
      const strength=charging?this.pastimes!.charge(performance.now()):game.charge(performance.now()),pct=Math.round(strength*100)
      const angle=Math.round(releaseAngle(p.pitch)*180/Math.PI)
      const label=note?deed?.score?.(strength)??tr('Сила ')+pct+'%':holding?tr('Сила ')+pct+tr('% · Кут ')+angle+'°':
        game.airborne||game.result>0?tr('Відскоки ')+game.skips+(game.record?tr(' · Новий рекорд!'):tr(' · Рекорд ')+game.best):
        tr('Утримуйте для сили · Рекорд ')+game.best
      this.shown.html('stoneScore',label+(holding||charging?'<i style="width:'+pct+'%"></i>':''))
    }
    el('sit').hidden=!seat&&!stone&&!host&&!hungry&&!this.lightFluff&&!skip&&!deed&&!wheel&&!bell
    this.shown.html('sit',bell?tr('Дзвінок'):wheel?tr('За кермо'):deed?(charging?tr('Відпустити'):deed.label)+(this.padUsed?' <kbd>B / ○</kbd>':' <kbd>E</kbd>'):skip?(holding?tr('Відпустити'):tr('Пустити жабку'))+' <kbd>E</kbd>':this.lightFluff?tr('Підпалити пух')+' <kbd>E</kbd>':hungry?tr('З’їсти шаурму')+' <kbd>E</kbd>':stone?tr('Залишити монету')+' <kbd>E</kbd>':host?(isCossack()?tr('Повернути козацький стрій'):tr('Посвята в козаки'))+' <kbd>E</kbd>':!seat?'':'rig' in seat?(p.seat?tr('Злізти'):seat.rig.guest?tr('Розкрутити'):seat.rig.kind==='disc'?tr('Покататися'):tr('Гойдатися'))+' <kbd>E</kbd>':p.seat?tr('Встати')+' <kbd>E</kbd>':tr('Сісти за столик')+' <kbd>E</kbd>')
    // A table or a coin takes a closer step than a talk does, so it goes first.
    const talk=!!said&&!car&&!offer&&!lift
    this.near=!wheel&&!bell&&!el('sit').hidden&&(p.seat||ride.hidden||talk)?'sit':ride.hidden?undefined:carKey?'car':'ride'
    // One key cannot offer two things. Fingers can press either button.
    if(!this.touch){ride.hidden=this.near!=='ride'&&this.near!=='car';el('sit').hidden=this.near!=='sit';el('mode').hidden=!!p.room&&this.near==='ride'}
    const alternate=this.near==='sit'?deed?.alternate:undefined
    // A phone has no G, so it offers a wave beside another player on foot.
    if(this.touch&&now-this.looked>700){
      this.looked=now
      this.meeting=now-this.waved>20000&&!this.gesture.move&&!this.paused&&!this.photo.active&&!this.operator&&afoot(p)&&
        !!this.others?.().some(o=>!o.drive&&Math.hypot(o.x-p.x,o.z-p.z)<12&&Math.abs(o.y-p.y)<3)
    }
    el('alternate').hidden=!alternate&&!this.meeting
    if(!alternate&&this.meeting)this.shown.html('alternate',tr('Помахати'))
    if(alternate)this.shown.html('alternate',alternate.label+(this.padUsed?' <kbd>X / □</kbd>':' <kbd>Y</kbd>'))
    // The round button already sits the player in their own car.
    if(this.touch&&this.near==='car'&&!free&&!lift&&!rail)ride.hidden=true
    // Behind the arrival questions nobody reads it yet.
    if(!this.paused)this.hints(hintMode(p),now,!document.body.classList.contains('compactHud'),
      p.drive&&!p.ride?drivingPrompt(p.speed,now,this.recoverHintUntil):undefined)
    el('sip').hidden=!p.cafe
    el('cheer').hidden=!p.cafe
    this.shown.html('cheer',p.cafe?tr('Будьмо!')+' <kbd>G</kbd>':'')
    this.shown.html('sip',!p.cafe?'':(p.cafe.drink==='beer'?tr('Ковток пива'):this.drink?.cake.left===0?tr('Ковток кави'):tr('Кава й торт «Іній»'))+' <kbd>'+tr('Пробіл')+'</kbd>')
    const lit=!!this.smoke?.lit
    // The round button already takes the drags on a phone.
    el('puff').hidden=!lit||this.touch
    el('stub').hidden=!lit
    this.shown.html('puff',lit?tr('Затяжка')+' <kbd>O</kbd>':'')
    this.shown.html('stub',lit?tr('Викинути')+' <kbd>'+tr('тримайте O')+'</kbd>':'')
    const pos:Point=[p.x,p.z],place=atlas.city.places.find(a=>distance(pos,a.p)<(a.id==='home'?38:33))
    const atStop=!p.trip&&!p.drive&&distance(pos,polyakWalk.at(-1)!)<9
    const nearHome=Math.hypot(p.x-5,p.z+146)<45&&p.x<30
    const road=p.world.street(p.x,p.z,true,true).edge?.r.name,street=road&&placeName(road)
    let title=atStop?tr('Площа ім. О.В. Поляка'):(place&&placeName(place.name))||(nearHome?tr('Правди, 6'):street||tr('Запоріжжя'))
    let detail=atStop?tr('Зупинка · Соборний проспект'):(place&&placeName(place.current))||(nearHome?placeName(atlas.city.places[0].current):street?cityDistrict(p.x,p.z)??tr('Запоріжжя'):'')
    if(p.trip){
      const service=p.trip.car.service!
      title=serviceName(service)
      if(service.trolley){
        const {stops,to}=service.line
        const next=service.atStop??stops[stops.indexOf(service.last??-1)+1]
        const name=this.stopName(next)
        const prefix=service.atStop?tr('Зупинка'):next===stops.at(-1)?tr('Кінцева в грі'):tr('Далі')
        detail=prefix+' · '+placeName(name)
        if(to)title+=' → '+placeName(to)
      }else detail=service.outOfService||service.noMoreStops?tr('Кінець маршруту'):street??tr('Запоріжжя')
    }
    if(p.drive&&p.borrowed?.bus)detail=tr('За кермом')+(english?': ':' ')+serviceName(p.borrowed.bus.service!)
    if(tram){title=tramName(tram.line?.ref);detail=street??tr('Запоріжжя')}
    if(p.ride&&this.rides?.driver)detail=tr('За кермом')+(english?': ':' ')+this.rides.driver
    else if(this.vessels?.active){
      detail=title===tr('Запоріжжя')?'':title
      title=this.vessels.name
    }
    if(p.swim&&!this.vessels?.active){
      title=tr('Вплав')
      detail=tr('Запоріжжя')
    }
    if(p.swing){
      title=p.swing.rig.kind==='disc'?tr('Карусель'):tr('Гойдалка')
      detail=p.swing.rig.kind==='swing'?(this.touch?tr('Джойстик у такт вперед-назад'):tr('W / S у такт для сонечка')):
        this.touch?tr('Розгін — джойстик уперед'):street??tr('Запоріжжя')
    }else if(p.seat){
      title=p.seat.venue?placeName(p.seat.venue):tr('Тераса кафе')
      detail=p.seat.venue?tr('Тераса кафе'):street??tr('Запоріжжя')
    }
    if(p.room){
      title=p.room.title??tr('Під’їзд')
      detail=street??tr('Запоріжжя')
    }else if(p.inClub){
      title=tr('Ігротека')
      detail=tr('Комп’ютерний клуб · спогад')
    }
    this.shown.text('name',title);this.shown.text('addr',detail)
    this.touchExit()
    const locationKey=street&&title===street?street+'|'+detail:title
    if(title&&locationKey!==this.lastLocation){
      this.lastLocation=locationKey
      const place=el('place')
      place.classList.remove('arrived')
      void place.offsetWidth
      place.classList.add('arrived')
    }
    const gaming=document.body.classList.contains('gaming')
    // A pin set at the wheel gets a road route. On foot it stays a straight
    // line, and a game brings its own.
    const following=this.convoy.update(atlas,now,this.findPeer)
    let way=p.drive&&atlas.goal&&!atlas.walk&&!gaming?this.gps.frame(pos,p.yaw,atlas.goal,now):undefined
    if(atlas.walk)atlas.guide=walkGuide(pos,atlas.timed?.drive?descentFrom(pos,p.y):atlas.walk)
    else if(!gaming){
      atlas.guide=way?.guide
      if(!p.drive||!atlas.goal)this.gps.reset()
    }
    if(p.drive||tram?.driver){
      const {kmh,gear,dial}=speedReadout(p.speed,p.gear)
      this.shown.text('kmh',String(kmh));this.shown.text('gear',tram?'':gear)
      el('gear').classList.toggle('reverse',gear==='R')
      el('dial').style.strokeDasharray=dial*100+' 200'
      this.nitroGauge()
    }
    if(!this.paused&&!gaming&&this.trip.current()){
      const previous=atlas.goal!
      this.trip.visit(!!way?.arrived,distance(pos,previous))
      if(previous!==atlas.goal)way=undefined
    }else if(!following&&!this.paused&&!atlas.timed&&!gaming&&atlas.goal&&(way?.arrived||distance(pos,atlas.goal)<(atlas.walk?1.55:5))){
      telemetry?.used('goal','reached')
      this.toast(tr('Ви на місці')+(way&&way.walk>25?tr(' · далі пішки ')+metres(distance(pos,atlas.goal)):''))
      atlas.goal=undefined
    }
    const disconnected=(electric?.unwired??0)>=1
    el('goal').hidden=!atlas.goal&&!tram?.driver&&!stop?.id&&!disconnected
    if(tram?.driver)this.tramBoard(tram)
    else if(!atlas.goal&&stop&&(stop.id||stop.open||disconnected)){
      const name=stop.id?placeName(this.stopName(stop.id)):''
      const header=disconnected?tr('Немає контакту з дротами'):stop.open?tr('У салоні ')+ridersIn(electric!):stop.at?tr('Зупинка'):tr('Далі')+' · '+metres(stop.gap)
      this.shown.html('goal','<strong>'+header+'</strong>'+(name?'<span style="white-space:normal">'+name.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</span>':''))
    }else if(atlas.goal){
      const mission=this.trip.label(distance(pos,atlas.goal)<(p.drive||p.craft?.active?55:9)||!!way?.arrived,p.seat?.venue==='Думка',p.drive||!!p.craft?.active)
      const left=metres(atlas.guide?.metres??distance(pos,atlas.goal))
      let [sign,pose]=signs[way?.turn??'ahead']
      if(!way){
        const target=atlas.guide?.next??atlas.goal
        pose='rotate('+(Math.atan2(target[0]-p.x,p.z-target[1])-p.yaw-p.view)+'rad)'
      }
      this.shown.html('goal',(mission?'<strong>'+mission+'</strong>':'')+icon(sign)+(way?.ahead===undefined?left:'<b>'+metres(way.ahead)+'</b><small>'+tr('ще')+' '+left+'</small>')+
        (following&&p.craft?.flying?this.convoy.altitude(p.y):'')+
        (atlas.timed?' · '+duration(atlas.timed.elapsed):''))
      el('goal').querySelector('svg')!.style.transform=pose
    }
    if(!document.body.classList.contains('clean'))atlas.render(true)
  }
}

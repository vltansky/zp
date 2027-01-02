import {verifyJoin} from './verifyJoin.ts'
import {tuningOf} from './carTuning.ts'
import {carIndex} from './carChoice.ts'
import {meetups} from './meetups.ts'
import type {MeetupList,MeetupNo,MeetupRequest} from './meetupWire.ts'
import {voiceChat} from './voiceChat.ts'
import {countdown,launchStand,type Fireworks} from './newYear/showPlan.ts'
import {tr} from './i18n.ts'
import {nameSelf} from './playerScan.ts'
import {Carousels} from './carousel.ts'
import {damageKey,type Repair,type Strike} from './streetDamage.ts'
import type {Point} from './types.ts'
import {pinMessage,readPin,toastPair} from './together.ts'
import {cityTabs,tabRoute} from './cityTabs.ts'
import {telemetry} from './telemetry.ts'
import type {Controls} from './control.ts'
import {Vector3} from 'three'
import {cityChat} from './cityChat.ts'
import {blockedMessage,sharesContact} from './chatFilter.ts'
import {cabin} from './cabinMode.ts'
import {ridePlay} from './ridePlay.ts'
import {fillSeats} from './driverSeat.ts'
import {peerCollision} from './peerCollision.ts'
import {overlappingCars} from './driveGhost.ts'
import {awayPlace,carFields,code,honoured,hullFields,readRide,seatFields,type Rider} from './sharedRide.ts'
import {wireModel} from './streetRide.ts'
import {codeOfPerson,ownPerson,personFields} from './person.ts'
import {cityActors} from './cityActors.ts'
import {coatOf} from './carCoat.ts'
import {cityNumber,closeReason,configuredCity,endpoint,revision,type Act,type ChatViewWire,type Npc,type Pose} from './cityWire.ts'
import {companyReach,posePeriod,sendBudget,stillPeriod} from './sendBudget.ts'
import {goMeter,linkLag} from './peerDrive.ts'
import {citySeat} from './citySeat.ts'
import {holdTime} from './heldPeers.ts'
import {heartbeat} from './heartbeat.ts'
import {canLead,hostPace} from './hostPace.ts'
import {moderation} from './moderation.ts'
import {askCities} from './cityList.ts'
import {arrival,cityServers} from './cityServers.ts'
import {idleSeat} from './idleSeat.ts'
import {awayNote} from './awayNote.ts'
import {own,type Role} from './roleBadge.ts'
import type {Score} from './playerScore.ts'
import {ownScore} from './scoreboard.ts'
import type {Guest} from './traffic.ts'
import type {npcSync} from './npcSync.ts'
import {hud,players,roster,shownName,type Link} from './cityHud.ts'
import {sharedSpawn,spawnSlot,spawnSlots} from './spawnSlots.ts'
import {playsSolo} from './spawnStreets.ts'
import {cafeSeats,wireSeats,seatAtPose} from './cafeSeats.ts'
import {clink} from './clink.ts'
import {modeOf,openModes,type Ask,type ModeId} from './modes/list.ts'
import {isMode,type BaseTick,type Status} from './modes/wire.ts'
import {friendInvite} from './friendInvite.ts'
import {isRally,type Act as RallyAct,type Kind as RallyKind,type Rally,type RallyEvent} from './rally/plan.ts'
import {sound} from './radio.ts'

type Peer={name:string,pose?:Pose,role?:Role,score?:Score}
type Event=
  |Strike|Repair|Fireworks|RallyEvent|Status|BaseTick
  |{type:'fireworks-wait',until:number}
  |{type:'welcome',voiceV2?:boolean,voice?:boolean,city?:number,cities?:true,damage?:Strike[],name:string,roomId?:string,roster:Peer[],chat:boolean,rate?:number,resume?:string,reports?:true,meetups?:true,badges?:true,scores?:true,styles?:true,moderation?:true,host?:true,stream?:true,fireworks?:true,fireworksNow?:number,show?:Fireworks,rally?:true,rallyNow?:number,rallyState?:Rally,release?:string}&Partial<Record<ModeId,Status>>
  |{type:'release',script:string}
  |{type:'chat',name:string,text:string,id:number,reportId?:string}
  |{type:'chat-erase',reportId?:string,items:{name:string,text:string}[],names?:string[]}
  |{type:'join'|'leave',name:string}
  |{type:'role',name:string,role:Role}
  |{type:'scores',list:[string,Score][]}
  |{type:'moderated',name:string,act:Act,ok:boolean}
  |{type:'muted'}
  |{type:'host',name?:string}
  |MeetupList|MeetupNo
  |{type:'reject',id:number,reason?:'moderation'|'muted'}
  |Pose&{name:string}
  // The public relay batches nearby poses once per tick.
  |{type:'poses',list:(Pose&{name:string})[]}
  |Npc&{name:string}

export function multiplayer(ui:Controls,crowd:ReturnType<typeof npcSync>,...args:Parameters<typeof cityActors>){
  const page=new URL(location.href)
  const host=configuredCity(page,document.querySelector<HTMLMetaElement>('meta[name="zp-relay"]')?.content??'')
  const address=endpoint(page,host)
  if(!address&&(!tabRoute(page,host)||typeof BroadcastChannel==='undefined'))return
  let tabs:ReturnType<typeof cityTabs>|undefined
  const actors=cityActors(...args),cars=args[2]??[],me=new Vector3()
  const seats=ui.player.world?wireSeats(cafeSeats(ui.player.world)):[]
  actors.seating(seats)
  // A hidden page draws nobody, so nothing leaps there.
  actors.onLeap(placed=>{if(!document.hidden)telemetry?.lag.leap(placed)})
  if(ui.player.world)actors.setRoad((x,z,y)=>ui.player.world.ground(x,z,y,true))
  const carousels=new Carousels()
  ui.spinCarousel=name=>carousels.push(name)
  // Runs for every visible tag each frame, so lengths are compared first.
  function twin(name:string,nick:string){
    const same=(other?:string)=>other?.length===nick.length&&other.toLowerCase()===nick.toLowerCase()
    if(name!==self&&same(ui.nick))return true
    for(const [peer,body] of bodies)if(peer!==name&&same(body.nick))return true
    return false
  }
  // Never replace the protocol ID used for ownership, muting or seat codes.
  function display(name:string){
    const nick=name===self?ui.nick:bodies.get(name)?.nick
    return shownName(name,nick,!!nick&&twin(name,nick))
  }
  // Names of other players seated at the local table.
  ui.fireworkStarter=name=>name===self||chat.allows(name)?display(name):''
  ui.company=()=>{
    const me=ui.player.cafe
    if(!me)return []
    return [...bodies].filter(([,b])=>seatAtPose(seats,b)?.table===me.table).map(([name])=>display(name))
  }
  // Where everyone else is, for the maps. The relay covers the whole city.
  ui.others=()=>[...bodies].map(([name,{x,y,z,yaw,model,hull,ride,away}])=>({peer:name,away:!!away,name:display(name),x,y,z,yaw,drive:model>=0||!!hull||!!ride}))
  const peers=new Map<string,number>(),roles=new Map<string,Role>(),scores=new Map<string,Score>()
  // A short outage: the timer that ends it, and who was here when it began.
  let gap=0,was='',known:string[]=[]
  // Whether this relay checks badges, the pass it has from us, and whether it lets admins act.
  let badges=false,passed='',moderated=false
  // Whether this relay shares scores, the last one sent and when to look again.
  let lastTuning=0,styled=false,scored=false,told='',tellAt=0
  let roomId:string|undefined,fireworks=false,rally=false,modes=new Set<ModeId>()
  let fastRetryAt=0
  let socket:WebSocket|undefined,self='',retry=0,attempt=0,ack=0,request=0,waiting=0
  let budget=sendBudget()
  const meter=goMeter(),lag=linkLag()
  // The last pose of this connection, for a hidden tab that draws no frames.
  let latest:Omit<Pose,'type'|'seq'|'jump'>|undefined
  let previous='',seq=0,jump=true,last=0,lastSeen=0,solo=playsSolo(),chatOn=false,link:Link='solo',still=0
  // A relay without `rate` still caps poses at 5/s. Tabs have no cap.
  const legacy=210,fast=100
  let interval=legacy,stream=false,next=0,period=0
  // Public players share one opening spawn. A later guest still parked there
  // takes the next free bay. Solo play and QA keep the surveyed spawn.
  const p0=ui.player
  let origin=sharedSpawn(page,address)&&p0.drive?
    {x:p0.x,z:p0.z,yaw:p0.yaw}:undefined
  let parked=origin
  const bodies=new Map<string,Rider>()
  p0.peerOverlap=()=>{
    for(const peer of bodies.values())if(overlappingCars(p0,peer))return true
    return false
  }
  const solids=p0.peers=peerCollision(p0,what=>telemetry?.used('peer-crash',what))
  // Cars that can be met soon. Ghosts, whoever is away and the car this player
  // rides in stay open to drive through.
  function* solidCars(now:number){
    for(const [name,b] of bodies)
      if(b.model>=0&&!b.ride&&!b.ghost&&!b.away&&name!==rides.driver&&Math.abs(b.x-p0.x)<80&&Math.abs(b.z-p0.z)<80&&!actors.stale(name,now))
        yield [name,b.model] as const
  }
  const damage=ui.player.damage
  if(damage){
    damage.neighbours=()=>bodies.values()
    damage.publish=hit=>{
      if(tabs)tabs.strike(hit)
      else if(damage.managed){
        // Nobody to tell during a short outage. The next welcome settles it.
        if(!self)return
        if(socket&&ready(performance.now()))post(socket,JSON.stringify(hit))
        else damage.repair(damageKey(hit))
      }
    }
  }
  const guests:Guest[]=[]
  const serial=(name:string)=>Number(/^Гість (\d+)$/.exec(name)?.[1]??NaN)
  // Guest numbers order relay players. Tabs and private peers have no number
  // but distinct names, which both sides sort the same way.
  const before=(a:string,b:string)=>{
    const x=serial(a),y=serial(b)
    return Number.isNaN(x)||Number.isNaN(y)?a<b:x<y
  }
  const rides=ui.rides=ridePlay(ui,bodies,()=>self,before,actors.pace,name=>roles.has(name))
  // Nobody below shares the traffic of somebody up in the air.
  const aloft=(name:string)=>{
    const b=bodies.get(name)
    if(!b?.ride)return !!b?.hull&&b.hull.kind!=='boat'&&!b.hull.landed
    for(const [driver,h] of bodies)if(h.hull&&code(driver)===b.ride.code)return h.hull.kind==='heli'&&!h.hull.landed
    return b.ride.code===code(self)&&!!ui.player.craft?.flying
  }
  // A helicopter called over is shown to everyone as if this player had landed
  // it there and got out: that is how others learn where one stands. It lasts
  // longer than the 2 s between the updates that far players get.
  const showing=2400
  let shownFrom=0,contested=false
  function delivery(now:number){
    const p=ui.player,own=p.craft?.called
    if(!own){shownFrom=0;contested=false;return}
    // In a car the passengers would lose their driver. It waits until later.
    if(p.drive||p.trip||p.seat||p.ride||p.passage||p.craft!.active)return
    shownFrom||=now
    if(now-shownFrom<showing)return own
    p.craft!.announced()
    shownFrom=0;contested=false
  }
  // Last snapshot time per broadcasting player, on the performance clock.
  const hosts=new Map<string,number>()
  // The relay's choice of host, when it makes one. `managed` is off for tabs and older relays.
  let managed=false,assigned:string|undefined,reports=false
  const seat=citySeat()
  const pace=hostPace()
  let hosting=false,npcSeq=0,lastNpc=0,greeted=false
  // The server asked for by an invitation or in the list. Reconnects ask again.
  let wanted=cityNumber(page.searchParams),moved=false
  if(wanted){
    seat.keep(undefined)
    // A reload must return to the server of the seat key, not of the invitation.
    const at=new URL(location.href)
    at.searchParams.delete('city')
    history.replaceState(history.state,'',at)
  }
  // The earliest nearby player who is already broadcasting leads. Anyone with
  // a later player nearby and no leader broadcasts. A bus ride keeps its own
  // simulation because the trip follows a local vehicle.
  function role(now:number){
    const p=ui.player
    const reach=(name:string,keep:boolean)=>{
      const b=bodies.get(name)
      return !!b&&!aloft(name)&&Math.hypot(b.x-p.x,b.z-p.z)<(keep?220:150)
    }
    let leader:string|undefined
    if(managed){
      // Follow only somebody already broadcasting. Until a new host starts,
      // the previous one's last snapshot carries the street.
      const live=(name?:string)=>name!==undefined&&name!==self&&now-(hosts.get(name)??-Infinity)<1500?name:undefined
      if(ui.traffic&&!p.trip&&assigned&&assigned!==self)leader=live(assigned)??live(crowd.host)
    }else if(ui.traffic&&!p.trip)for(const [name,at] of hosts)
      if(now-at<1500&&before(name,self)&&reach(name,name===crowd.host)&&(!leader||before(name,leader)))leader=name
    if(socket&&crowd.host!==leader){
      const last=crowd.host===undefined?undefined:hosts.get(crowd.host)
      if(last!==undefined&&now-last>=1500)telemetry?.lag.expire(now)
      else telemetry?.lag.leave()
      if(leader&&!document.hidden)telemetry?.lag.sample(leader,hosts.get(leader)!)
    }
    crowd.follow(leader,p,args[1])
    if(managed)hosting=assigned===self&&ui.traffic&&!p.craft?.flying
    else hosting=!leader&&ui.traffic&&!p.craft?.flying&&[...bodies.keys()].some(name=>before(self,name)&&reach(name,hosting))
  }
  // How many players are near enough to need smooth motion from this one.
  function company(p:{x:number;z:number}){
    let count=0
    for(const b of bodies.values())if(Math.hypot(b.x-p.x,b.z-p.z)<companyReach)count++
    return count
  }
  function settled(){
    const p=ui.player
    if(origin&&parked&&(!p.drive||p.speed||p.side||p.yaw!==origin.yaw||Math.hypot(p.x-parked.x,p.z-parked.z)>.01))origin=undefined
    return !origin
  }
  function settle(){
    if(settled()||!origin||!self)return
    const mine=serial(self),p=ui.player
    // Only earlier guests hold a bay, so two simultaneous arrivals never both yield.
    const others=[...bodies].filter(([name])=>serial(name)<mine).map(([,body])=>body)
    const slot=spawnSlot(spawnSlots(p,origin),others,parked)
    if(slot.x===parked!.x&&slot.z===parked!.z)return
    p.x=slot.x;p.z=slot.z;p.y=p.world.ground(slot.x,slot.z,p.y,true)
    parked=slot
    jump=true
  }
  function show(next:Link=link){
    link=next
    const view=hud(link,peers.size,display(self))
    ui.room={...view,names:[...peers.keys()].map(display),roles:new Map([...roles].map(([name,role])=>[display(name),role])),
      scores:new Map([...scores].map(([name,score])=>[display(name),score])),
      away:new Set([...bodies].filter(([,b])=>b.away).map(([name])=>display(name)))}
    const chatOnline=link==='online'?chatOn:view.online
    chat.status(view,chatOnline)
    chat.system(chatOnline?'connected':link==='connecting'||link==='reconnecting'?'paused':'ended')
    chat.admin(link==='online'&&moderated&&roles.get(self)==='admin')
    if(link!=='online')globalThis.dispatchEvent?.(new CustomEvent('zp-release-relay',{detail:{online:false}}))
  }
  function post(ws:WebSocket,raw:string){
    if(raw!=='ping'){
      ws.send(raw)
      if(!budget.sent())return
    }
    // Finish any preceding stall before timing a new round trip.
    telemetry?.ping()
    ws.send('ping')
    budget.sent(true)
  }
  const ready=(now:number)=>socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<8192&&budget.free(now)
  const moderationNotice=()=>tr('Повідомлення заблоковано. Змініть текст і спробуйте ще раз.')
  // A snapshot for the owner's chat history, taken only when a message is sent.
  function sentView():{view?:ChatViewWire}{
    try{
      const p=ui.player,cam=args[1]
      if(!cam||![p.x,p.y,p.z].every(Number.isFinite))return {}
      const d=cam.getWorldDirection(new Vector3())
      const bearing=Math.atan2(d.x,-d.z)
      const yaw=Math.round(((bearing*180/Math.PI)%360+360)%360*10)/10%360
      const pitch=Math.round(Math.asin(Math.max(-1,Math.min(1,d.y)))*180/Math.PI*10)/10+0
      if(!Number.isFinite(yaw)||!Number.isFinite(pitch))return {}
      return {view:[Math.round(p.x*100)/100+0,Math.round(p.y*100)/100+0,Math.round(p.z*100)/100+0,yaw,pitch]}
    }catch{return {}}
  }
  function send(text:string,retryDraft:boolean){
    if(blockedMessage(text))return chat.finish(moderationNotice())
    if(sharesContact(text))return chat.finish(tr('Посилання й номери телефонів у чаті не надсилаються'))
    if(tabs){
      if(!tabs.chat(++request,text))return chat.finish(tr('Немає інших вкладок'))
      // BroadcastChannel does not echo to the sending tab or acknowledge delivery.
      chat.finish()
      chat.append(self,text,true,display(self))
      return
    }
    if(!socket||socket.readyState!==WebSocket.OPEN)return chat.finish(tr('Немає зв’язку'))
    // Timeout leaves the ID live for a late echo or an explicit retry on this socket.
    // Disconnect invalidates it because the relay assigns a new guest on reconnect.
    if(!retryDraft||!waiting)waiting=++request
    idle?.talked()
    try{post(socket,JSON.stringify({type:'chat',text,id:waiting,...sentView()}))}
    catch{
      waiting=0
      return chat.finish(tr('Немає зв’язку'))
    }
    ack=window.setTimeout(()=>chat.finish(tr('Доставку не підтверджено'),true),5000)
  }
  function toggle(){
    if(link==='outdated'){globalThis.dispatchEvent?.(new Event('zp-reload-requested'));return}
    solo=!!tabs||!!socket||link==='reconnecting'
    idle?.forget()
    try{sessionStorage.setItem('zp-solo',solo?'1':'0')}catch{/* The choice then lasts until a reload. */}
    if(solo){
      stop('solo')
      if(address)ui.toast(tr('Ви граєте соло. «У місто» повертає до спільного міста.'))
    }else connect()
  }
  function report(name:string,reportId?:string){
    if(!socket||socket.readyState!==WebSocket.OPEN)return false
    try{post(socket,JSON.stringify({type:'report',name,reportId}))}catch{return false}
    return true
  }
  const chat=cityChat(ui,send,toggle,report,()=>admin.open(),
    ()=>[...peers.keys()].map(name=>({name,label:display(name),me:name===self})))
  const voice=voiceChat(ui,args[1],bodies,chat.muted,display,(name,on)=>{
    actors.speaking(name,on)
    if(on)ui.atlas.talking.add(name)
    else ui.atlas.talking.delete(name)
  },name=>reports&&report(name))
  chat.onMute=voice.syncMute
  const admin=moderation(ui,()=>[...peers.keys()].filter(name=>name!==self).map(name=>{
    const b=bodies.get(name)
    return {name,label:display(name),role:roles.get(name),metres:b&&Math.hypot(b.x-ui.player.x,b.z-ui.player.z)}
  }),(name,act)=>{
    if(!socket||socket.readyState!==WebSocket.OPEN)return false
    post(socket,JSON.stringify({type:'moderate',name,act}))
    return true
  })
  const servers=address?cityServers(address,()=>ui.city,move):undefined
  // Player meetups («Збори»): only a relay that announced them gets meetup messages.
  let meetupRelay=false
  const board=meetups(ui,{
    send(event:MeetupRequest){
      if(!meetupRelay||!socket||socket.readyState!==WebSocket.OPEN)return false
      post(socket,JSON.stringify(event))
      return true
    },
    admin:()=>moderated&&roles.get(self)==='admin',
    display
  })
  friendInvite(ui,{self:()=>self,id:()=>roomId,online:()=>link==='online'&&!!socket,bodies,display})
  // Everyone else changes, the player stays where they are.
  function move(city:number){
    // The list can still be open while a lost connection waits for its next try.
    if(!socket&&!retry||city===ui.city)return
    idle?.forget()
    go(city)
  }
  function go(city:number|undefined,key?:string,quiet=false){
    wanted=city
    moved=!quiet
    seat.keep(key)
    origin=undefined
    stop('connecting')
    connect()
  }
  const idle=address?idleSeat({
    city:()=>ui.city,
    online:()=>peers.size,
    riding:()=>!!rides.driver||[...bodies.values()].some(b=>b.ride?.code===code(self)),
    carried:()=>!!rides.seat||!!ui.player.trip||!!ui.player.swing,
    leave(){
      stop('away')
      awayNote(ui,()=>idle?.enter())
    },
    linked:()=>link==='online'||link==='connecting'||link==='reconnecting',
    key:()=>seat.key,
    place:()=>ui.player,
    go,
    cities:()=>askCities(address),
    toast:(text,ms)=>ui.toast(text,ms),
    report:telemetry?.idle
  }):undefined
  if(idle)ui.away=()=>idle.still
  // A hidden tab draws no frames, so its mark goes out with the heartbeat.
  function markAway(){
    if(!latest||!socket||!idle?.still||!ready(performance.now()))return
    // It neither moves nor simulates traffic.
    const state={...latest,host:undefined,go:undefined}
    latest=undefined
    post(socket,JSON.stringify({type:'pose',...state,x:awayPlace(state.x),z:awayPlace(state.z),
      // Its car has long been a ghost for the others and must not turn solid.
      ...(state.model>=0?{ghost:true}:{}),seq:++seq,jump:false,sent:Math.round(performance.now())}))
  }
  // Use the existing ordered transport without touching the pending chat draft.
  let offered:{from:string;point:Point;until:number}|undefined
  let pendingPin=0,pinTimeout=0
  function companion(name:string){
    const b=bodies.get(name),p=ui.player
    if(!b||!chat.allows(name))return false
    if(p.cafe)return seatAtPose(seats,b)?.table===p.cafe.table
    if(rides.driver)return name===rides.driver||b.ride?.code===code(rides.driver)
    return (p.drive||!!p.craft?.active)&&b.ride?.code===code(self)
  }
  function finishPin(ok:boolean){
    clearTimeout(pinTimeout)
    pendingPin=0
    ui.toast(ok?tr('Точку надіслано · друзі можуть прийняти її на мапі'):tr('Точку не доставлено. Спробуйте ще раз.'))
  }
  const available=()=>!!(tabs||chatOn&&socket)&&[...bodies.keys()].some(companion)
  ui.crew={
    available,
    share(point){
      if(!available()||waiting||pendingPin)return false
      const text=pinMessage(point)
      if(!readPin(text,ui.atlas.city.bounds))return false
      if(tabs){
        if(!tabs.chat(++request,text))return false
        finishPin(true)
      }else{
        if(!socket||!ready(performance.now()))return false
        pendingPin=++request
        try{post(socket,JSON.stringify({type:'chat',text,id:pendingPin,...sentView()}))}
        catch{pendingPin=0;return false}
        pinTimeout=window.setTimeout(()=>finishPin(false),6000)
      }
      return true
    },
    offered(take=false){
      const pin=offered
      if(!pin)return
      const valid=performance.now()<pin.until&&companion(pin.from)
      if(!valid||take)offered=undefined
      if(valid)return {name:display(pin.from),point:pin.point}
    }
  }
  let pair=toastPair()
  function raise(name:string){
    const seat=ui.player.cafe
    if(!seat||!ui.drink||name&&!companion(name))return false
    const friend=pair(seat,name,performance.now())
    if(!friend||!companion(friend))return false
    ui.drink.round()
    actors.round(friend)
    ui.toast(tr('Будьмо разом · ')+display(friend)+(seat.drink==='coffee'?tr(' · ще кава й торт!'):tr(' · ще по келиху!')))
    return true
  }
  ui.toastTogether=()=>raise('')
  ui.onNick=()=>show()
  const games=()=>[carousels,ui.pebble,ui.pastimes]
  // Everything of other players left on the screen.
  function clearCity(){
    clearTimeout(gap)
    gap=0
    rides.lost()
    damage?.reset()
    actors.clear()
    if(ui.player.craft)ui.player.craft.places=[]
    fillSeats(cars[ui.player.model],[])
    for(const game of games())game?.clear()
  }
  // Most outages end within two seconds. Until then the others stay as a
  // picture. The roster, bodies and hosts are gone at once, so nothing counts
  // them, collides with them or boards them.
  function holdCity(now:number){
    was=self
    known=[...peers.keys()]
    actors.hold(self,now)
    rides.hold(now,args[5])
    gap=window.setTimeout(clearCity,holdTime)
  }
  // Settles the held picture with a new roster. `event` still has the old `roomId` to compare with.
  function resume(event:Event&{type:'welcome'}){
    clearTimeout(gap)
    gap=0
    const same=!!event.roomId&&event.roomId===roomId,stay=same&&event.name===was,{driver}=rides
    // Without the same names on both sides nobody can go on steering for this player.
    if(!stay)rides.lost()
    if(same){
      const here=new Set(event.roster.map(p=>p.name))
      for(const name of known)if(!here.has(name))for(const game of games())game?.leave(name)
    }else for(const game of games())game?.clear()
    actors.welcome(performance.now(),same,stay,driver)
  }
  let verification:AbortController|undefined
  function stop(next:Link,reconnecting=false){
    verification?.abort()
    verification=undefined
    voice.connect()
    if(!reconnecting||!gap)clearCity()
    clearTimeout(retry)
    clearTimeout(ack)
    clearTimeout(pinTimeout)
    pendingPin=0
    offered=undefined
    pair=toastPair()
    retry=waiting=0
    const old=socket
    // Invalidate callbacks before closing. A late close must not clear a new roster.
    socket=undefined
    old?.close()
    tabs?.close()
    tabs=undefined
    fireworks=rally=false
    ui.rally?.gone(reconnecting)
    modes=new Set()
    ui.onModes?.(hub=>hub.gone(reconnecting))
    stream=false
    lag.reset()
    self=previous=''
    latest=undefined
    jump=true
    telemetry?.crowd()
    peers.clear()
    roles.clear()
    scores.clear()
    badges=moderated=scored=false
    passed=''
    if(!reconnecting){
      admin.close()
      servers?.close()
    }
    ui.city=undefined
    servers?.show()
    bodies.clear()
    solids.clear()
    telemetry?.lag.reset()
    hosts.clear()
    hosting=managed=reports=false
    assigned=undefined
    crowd.follow(undefined)
    crowd.guests([])
    // Keep outage timing through automatic retries only. Solo, pagehide
    // and terminal refusals end the current public session.
    if(!reconnecting){
      attempt=0
      telemetry?.connection.reset()
      chat.resetHistory()
    }
    show(next)
  }
  // A boat or a helicopter stays where another player got out of it.
  function moor(name:string){
    const b=bodies.get(name)
    if(b?.hull&&b.hull.kind!=='stork'&&(b.hull.kind==='boat'||b.hull.landed)){
      const {x,y,z,yaw,hull:{kind,index}}=b
      left.push({kind,index,x,y,z,yaw,vip:roles.has(name)})
    }
  }
  const left:Parameters<NonNullable<Controls['player']['craft']>['park']>[0][]=[]
  function receive(event:Event){
    if(event.type==='release'&&typeof event.script==='string')return void globalThis.dispatchEvent?.(new CustomEvent('zp-release',{detail:{script:event.script,relay:true}}))
    if(event.type==='meetups')return board.receive(event)
    if(event.type==='meetup-no')return board.refused(event)
    if(isRally(event))return ui.rally?.receive(event)
    if(isMode(event))return ui.onModes?.(hub=>hub.receive(event))
    if(event.type==='fireworks')return ui.onFireworks?.(event,event.name===self,!!tabs)
    if(event.type==='fireworks-wait')return ui.onFireworksWait?.(event.until)
    if(event.type==='strike')return void damage?.apply(event,event.work==='up')
    if(event.type==='repair')return damage?.repair(event.key)
    if(event.type==='welcome'){
      const kept=!!gap
      if(kept)resume(event)
      if(kept&&event.damage)damage?.sync(event.damage)
      else if(damage){
        damage.reset()
        // The old relay rejects unknown messages. Only publish after the
        // room has advertised support with an initial damage snapshot.
        damage.managed=!!event.damage
        for(const hit of event.damage??[])damage.apply(hit,true)
      }
      // Keep history across transport loss only if guest numbers still identify the same people.
      if(!event.chat||!event.roomId||event.roomId!==roomId)chat.resetHistory()
      voice.connect(event.voice&&event.chat?socket:undefined,!!event.voiceV2,event.roomId)
      roomId=event.roomId
      nameSelf(self=event.name)
      managed=event.host===true
      reports=event.reports===true
      seat.keep(idle?idle.landed(event.city??1,event.resume):event.resume)
      ui.onCityJoin?.()
      fireworks=event.fireworks===true
      if(typeof event.fireworksNow==='number')ui.onFireworksClock?.(event.fireworksNow)
      if(event.show)receive(event.show)
      if(typeof event.release==='string')globalThis.dispatchEvent?.(new CustomEvent('zp-release',{detail:{script:event.release,relay:true}}))
      rally=event.rally===true
      ui.rally?.welcome(rally,event.rallyNow,event.rallyState)
      modes=new Set(openModes.filter(id=>event[id]))
      ui.onModes?.(hub=>hub.welcome(event))
      attempt=0
      roster(peers,event,self)
      badges=event.badges===true
      moderated=event.moderation===true
      passed=''
      roles.clear()
      styled=event.styles===true
      scored=event.scores===true
      board.support(meetupRelay=event.meetups===true)
      told='';tellAt=0
      scores.clear()
      for(const peer of event.roster)if(peer.score)scores.set(peer.name,peer.score)
      for(const peer of event.roster)if(peer.role)roles.set(peer.name,peer.role)
      for(const peer of event.roster)if(peer.pose){
        const pose=honoured(readRide(peer.pose),roles.get(peer.name))
        actors.receive(peer.name,pose)
        bodies.set(peer.name,pose)
        rides.receive(peer.name,pose)
      }
      chatOn=event.chat
      // Negotiate both directions. Old Workers reject paired messages and
      // old clients cannot sustain a 50 ms interval within their send budget.
      stream=event.stream===true
      if(stream)budget=sendBudget(true)
      interval=stream?50:typeof event.rate==='number'&&event.rate>=fast&&event.rate<=1000?event.rate:legacy
      show('online')
      settle()
      const city=event.city??1
      if(event.cities){
        ui.city=city
        servers?.show(city)
      }
      // Later reconnects must not leave this server for one that was full.
      const asked=event.cities?wanted:undefined
      // Away on the waiting server, a reconnect goes home by the seat key.
      if(asked!==city||idle?.away)wanted=undefined
      if(!greeted||moved){
        const others=peers.size-1,keys=ui.touch?'':tr(' Tab — хто в місті, T — чат.')
        ui.toast((moved||asked||city>1?arrival(city,peers.size,asked):others?tr('Ви у спільному місті, зараз ')+players(peers.size)+'.':tr('Це спільне місто: інші гравці з’являться тут самі.'))+keys,6500)
        greeted=true
        moved=false
      }
    }else if(event.type==='host'){
      assigned=event.name
    }else if(event.type==='moderated'){
      ui.toast(!event.ok?tr('Не вдалося. Гравець міг вийти, бути адміном або сидіти у вашій мережі.'):
        display(event.name)+(event.act==='mute'?tr(' · чат вимкнено на 30 хвилин'):tr(' · прибрано з міста на 30 хвилин')),4500)
    }else if(event.type==='muted'){
      voice.mute()
      ui.toast(tr('Адмін вимкнув вам чат на 30 хвилин.'),6500)
    }else if(event.type==='role'){
      roles.set(event.name,event.role)
      show()
    }else if(event.type==='scores'){
      for(const [name,score] of event.list)if(peers.has(name))scores.set(name,score)
      show()
    }else if(event.type==='join'){
      roster(peers,event,self)
      if(socket)show()
    }else if(event.type==='leave'){
      roster(peers,event,self)
      // The car this player rides in stays with them.
      const riding=rides.driver===event.name
      moor(event.name)
      if(offered?.from===event.name)offered=undefined
      carousels.leave(event.name)
      ui.pebble?.leave(event.name)
      ui.pastimes?.leave(event.name)
      bodies.delete(event.name)
      roles.delete(event.name)
      scores.delete(event.name)
      admin.gone(event.name)
      hosts.delete(event.name)
      if(crowd.host===event.name)telemetry?.lag.leave()
      crowd.forget(event.name)
      chat.clearLine(event.name)
      // Most are back in a moment. Nobody collides with the picture meanwhile.
      if(riding)actors.leave(event.name)
      else actors.part(event.name)
      if(socket)show()
    }else if(event.type==='poses'){
      for(const pose of event.list)receive(pose)
    }else if(event.type==='pose'){
      // A toast from a player seated at the local table.
      const pose=honoured(readRide(event),roles.get(event.name))
      const me=ui.player.cafe,prev=bodies.get(event.name),them=seatAtPose(seats,pose)
      const cheered=prev&&prev.seat===pose.seat?prev.cheer:undefined
      if(me&&them&&event.cheer!==undefined&&cheered!==undefined&&event.cheer!==cheered&&me.table===them.table){
        if(!raise(event.name))ui.toast(event.name+tr(': Будьмо!'))
        clink(ui.audio,sound.muted)
      }
      if(!pose.hull)moor(event.name)
      // Two players called the same helicopter at once: the earlier guest has it.
      const own=ui.player.craft?.called
      if(own&&pose.hull?.kind==='heli'&&pose.hull.index===own.index){
        if(!shownFrom||before(event.name,self)){
          ui.player.craft!.announced()
          if(shownFrom)ui.toast(tr('Цей гелікоптер щойно взяв ')+event.name,3200)
        }else contested=true
      }
      carousels.receive(event.name,pose,self,ui.player.swing)
      ui.pebble?.receive(event.name,event,ui.player)
      ui.pastimes?.receive(event.name,event)
      actors.receive(event.name,pose)
      const relabelled=prev?.nick!==pose.nick||prev?.away!==pose.away
      bodies.set(event.name,pose)
      if(relabelled)show()
      rides.receive(event.name,pose)
      if(origin)settle()
    }else if(event.type==='npc'){
      const now=performance.now()
      hosts.set(event.name,now)
      if(socket&&!document.hidden&&crowd.host===event.name)telemetry?.lag.sample(event.name,now)
      crowd.receive(event.name,event,now)
    }
    else if(event.type==='chat-erase'){
      const items=Array.isArray(event.items)?event.items.filter((i:{name?:unknown,text?:unknown})=>typeof i?.name==='string'&&typeof i?.text==='string'):[]
      const names=Array.isArray(event.names)?event.names.filter((n:unknown)=>typeof n==='string'):[]
      chat.erase(items,names,event.reportId)
    }
    else if(event.type==='chat'||event.type==='reject'){
      if(event.type==='chat'&&(blockedMessage(event.text)||sharesContact(event.text)))return
      if(pendingPin&&event.id===pendingPin&&(event.type==='reject'||event.name===self))finishPin(event.type==='chat')
      if(waiting&&event.id===waiting&&(event.type==='reject'||event.name===self)){
        // Only the matching relay echo confirms a draft. A retry reuses its
        // pending ID, while route pins and local tabs never own this slot.
        if(event.type==='chat')telemetry?.confirmed()
        clearTimeout(ack)
        waiting=0
        chat.finish(event.type==='reject'?(event.reason==='moderation'?moderationNotice():event.reason==='muted'?tr('Адмін вимкнув вам чат. Спробуйте пізніше.'):tr('Зачекайте й повторіть')):'')
      }
      if(event.type==='chat'&&event.id>(peers.get(event.name)??Infinity)){
        peers.set(event.name,event.id)
        if(event.text.startsWith('📍 Маршрут ')){
          const point=readPin(event.text,ui.atlas.city.bounds)
          if(point){
            if(companion(event.name)){
              offered={from:event.name,point,until:performance.now()+90000}
              ui.toast(display(event.name)+tr(' пропонує маршрут · відкрийте мапу'),4200)
            }
            return
          }
        }
        chat.append(event.name,event.text,event.name===self,display(event.name),reports,roles.get(event.name),event.reportId)
      }
    }
  }
  function connect(ticket?:string){
    // Every way in ends here. The recovery note closes the title, and that must
    // not seat a page that can no longer draw or drive.
    if(ui.pictureLost?.())return stop('solo')
    // Restored from the back-forward cache under the note: only its press takes a seat.
    if(idle?.gone)return stop('away')
    stop('connecting',true)
    if(!address){
      try{
        tabs=cityTabs(event=>{
          const before=peers.size
          if(event.type==='pose'&&!peers.has(event.name))peers.set(event.name,0)
          receive(event)
          if(before!==peers.size)show('tabs')
        },()=>damage?.snapshot()??[])
        ui.onCityJoin?.()
        nameSelf(self=tabs.name)
        interval=fast
        peers.set(self,0)
        show('tabs')
      }catch{stop('noTabs')}
      return
    }
    const url=new URL(address)
    url.searchParams.set('v',revision)
    url.searchParams.set('finishes','2')
    url.searchParams.set('damage','2')
    url.searchParams.set('fireworks','1')
    url.searchParams.set('rally','1')
    for(const id of openModes)url.searchParams.set(id,'1')
    url.searchParams.set('stream','1')
    url.searchParams.set('host','1')
    url.searchParams.set('voice','2')
    url.searchParams.set('heard','1')
    if(wanted)url.searchParams.set('city',String(wanted))
    const key=seat.key
    if(key)url.searchParams.set('resume',key)
    if(ticket)url.searchParams.set('ticket',ticket)
    const ws=socket=new WebSocket(url)
    ws.binaryType='arraybuffer'
    budget=sendBudget()
    lastSeen=Date.now()
    ws.onmessage=e=>{
      if(socket!==ws)return
      lastSeen=Date.now()
      if(e.data instanceof ArrayBuffer)return voice.play(e.data)
      if(e.data==='pong'){
        const now=performance.now(),ms=budget.pong(now)
        if(ms!==undefined){telemetry?.pong(ms,now);lag.pong(ms)}
        return
      }
      const event:Event=JSON.parse(e.data)
      if(voice.signal(event.type,'count' in event?Number(event.count):0))return
      // Compare before receive replaces the room. Only the change flag leaves this tab.
      if(event.type==='welcome')telemetry?.connection.welcome(performance.now(),
        roomId&&event.roomId?roomId!==event.roomId:undefined)
      receive(event)
    }
    ws.onclose=e=>{
      if(e.code!==4006)return lost(ws,e.code,closeReason(e.code,e.reason))
      if(socket!==ws)return
      stop('connecting',true)
      // Retry once with a fresh, short-lived ticket. Never loop on a failed challenge.
      if(ticket)return stop('solo')
      const check=verification=new AbortController()
      void verifyJoin(address,check.signal).then(pass=>{
        if(check.signal.aborted)return
        if(pass)connect(pass)
        else stop('solo')
      })
    }
  }
  function lost(ws:WebSocket,code:number,reason:string){
    if(socket!==ws)return
    const now=performance.now()
    telemetry?.connection.close(code,reason,now)
    telemetry?.fault('multiplayer',code)
    if(code===4001){globalThis.dispatchEvent?.(new Event('zp-outdated'));return stop('outdated')}
    if(code===4005){
      stop('banned')
      return ui.toast(tr('Вас прибрали з міста через скарги або рішення адміна. Спробуйте за пів години.'),6500)
    }
    if(code===4002||code===4003)return stop('full')
    // Spread the first retry after a shared shutdown. Reserve it for established
    // sessions once per 30 s so flapping links cannot exhaust the relay join limit.
    const quick=self&&code<4000&&now>=fastRetryAt
    if(quick)fastRetryAt=now+30000
    if(self)holdCity(now)
    stop('reconnecting',true)
    const base=Math.min(30000,1000*2**attempt)
    attempt++
    scheduleRetry(quick?50+Math.random()*200:base*(.8+.4*Math.random()))
  }
  // Pause only pending retries. Established sockets keep their heartbeat.
  // Check again inside the timer in case the browser froze it before hiding.
  function scheduleRetry(delay:number){
    clearTimeout(retry)
    retry=0
    if(document.hidden||!navigator.onLine)return
    retry=window.setTimeout(()=>{
      retry=0
      if(link==='reconnecting'&&!document.hidden&&navigator.onLine)connect()
    },delay)
  }
  function availability(){
    if(link==='reconnecting')scheduleRetry(50+Math.random()*200)
  }
  document.addEventListener('visibilitychange',availability)
  // A hidden page draws nothing, so its street stops for everybody around. Say
  // so at once instead of letting the relay wait until the traffic falls silent.
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden||!managed||!latest?.host||!socket||!ready(performance.now()))return
    latest={...latest,host:undefined,go:undefined}
    post(socket,JSON.stringify({type:'pose',...latest,seq:++seq,jump:false,sent:Math.round(performance.now())}))
    // The first picture after the return offers to lead again.
    previous=''
  })
  // The relay binds a verified badge to the connection. Rejoin without
  // it when the last paid second is spent, keeping the current city.
  // An edit must reach the next relay batch, even in a short visit.
  window.addEventListener('zp-style-changed',()=>{tellAt=0})
  window.addEventListener('zp-badge',()=>{
    if(!own.badge&&passed&&socket){
      stop('reconnecting',true)
      availability()
    }
  })
  window.addEventListener('online',availability)
  window.addEventListener('offline',availability)
  // Clock runs independently of rendering, including when the menu covers the city
  // or the tab is hidden.
  if(address)heartbeat(()=>{
    if(!socket)return idle?.tick(false)
    // Rendering has stopped for good, but this clock would hold the seat and
    // leave a parked car for others to draw.
    if(ui.pictureLost?.())return stop('solo')
    // A broken connection may never finish the close handshake. Retire it now,
    // so an eventual close callback cannot delay or cancel the replacement.
    if(Date.now()-lastSeen>30000)lost(socket,1006,'client_timeout')
    else if(socket.readyState===WebSocket.OPEN){
      post(socket,'ping')
      idle?.tick(!!self)
      if(document.hidden)markAway()
    }
  })
  window.addEventListener('pagehide',()=>stop('solo'))
  const menu=document.querySelector<HTMLDialogElement>('#cityMenu')
  window.addEventListener('pageshow',e=>{if(e.persisted&&!solo&&!menu?.open)connect()})
  // The title must not claim a public seat. Closing it joins every time: a page
  // restored from the back-forward cache behind the title is disconnected again.
  menu?.addEventListener('close',()=>{if(!solo&&link==='solo')connect()})
  const tagged=(name:string)=>display(name)+(bodies.get(name)?.away?tr(' · відійшов'):'')
  function draw(dt:number,now:number,visible:boolean){
    const p=ui.player,active=p.craft?.active
    return actors.frame(dt,now,tabs?0:lag.ms,chat.lines,self,bodies,me.set(p.x,p.y,p.z),active==='heli'?3.95:active==='boat'?1.7:p.drive?1.78:1.99,visible,rides.driver,tagged,roles,scores)
  }
  if(solo){
    stop('solo')
    if(address)ui.toast(tr('Збережено режим соло. «У місто» повертає до спільного міста.'))
  }else if(!address||!menu?.open)connect()
  return {
    warmAhead:actors.warmAhead,
    startFireworks(){
      if(tabs){
        const show:Fireworks={type:'fireworks',starts:Date.now()+countdown,name:tabs.name}
        tabs.fireworks(show)
        receive(show)
        return true
      }
      if(socket&&fireworks){
        if(ready(performance.now()))post(socket,JSON.stringify({type:'fireworks-request'}))
        else ui.toast(tr('Салют не запустився. Спробуйте ще раз.'))
        return true
      }
      return false
    },
    // An older relay drops a client for a message it does not know, so ask only after its welcome allowed it.
    rally(kind:RallyKind,act:RallyAct){
      if(!socket||!rally||!ready(performance.now()))return false
      post(socket,JSON.stringify({type:'rally-request',kind,act}))
      return true
    },
    mode(message:Ask){
      if(!socket||!modes.has(modeOf(message.type)!.id)||socket.readyState!==WebSocket.OPEN||socket.bufferedAmount>4096)return false
      // Not counted among the poses: the relay gives the stick a budget of its own.
      socket.send(JSON.stringify(message))
      return true
    },
    group:actors.group,
    swimmers:actors.swimmers,
    arrived:actors.arrived,
    setPeerLimit:actors.setLimit,
    jump(){
      jump=true
      origin=undefined
      // Held players belong to the place left behind.
      if(gap)clearCity()
      else actors.drop()
    },
    frame(dt:number,now:number,visible:boolean,trafficReady=true,shown=true){
      pace.frame(now)
      if(!self){
        if(gap&&shown)draw(dt,now,visible)
        return
      }
      settled()
      // The account may answer after the city does, so wait for both.
      if(badges&&own.badge&&own.badge!==passed&&socket&&ready(performance.now())){
        passed=own.badge
        post(socket,JSON.stringify({type:'badge',badge:own.badge}))
      }
      const car=ui.player
      const tuning=car.borrowed&&!car.borrowed.selected?0:tuningOf(carIndex(car))
      // Changing car must clear the previous finish on the next score batch.
      if(tuning!==lastTuning){lastTuning=tuning;tellAt=0}
      // Others see minutes, so once a minute is enough.
      if(scored&&now>=tellAt&&socket&&ready(performance.now())){
        tellAt=now+60000
        const raw=JSON.stringify({type:'score',score:ownScore(styled,tuning)})
        if(raw!==told)post(socket,raw)
        told=raw
      }
      const p=ui.player
      const go=meter.frame(p,dt,p.drive&&!rides.seat)
      const {driver}=rides
      rides.frame(dt,now)
      // The car taken over from a driver who did not return is this player's now.
      if(driver!==undefined&&driver!==rides.driver)actors.drop(driver)
      if(chat.writing&&p.drive)p.speed*=Math.exp(-dt*8)
      // Lone walkers need fresh positions at the launch stand for relay validation.
      const activePose=p.drive||!!p.trip||!!p.craft?.hull||!!p.craft?.called||!!p.swing||
        Math.abs(p.x-launchStand[0])<25&&Math.abs(p.z-launchStand[1])<25
      const cadence=tabs?interval:posePeriod(interval,peers.size,activePose,company(p))
      let motion=''
      if((jump||period!==cadence||now>=next)&&(tabs||ready(performance.now()))){
        // Keep the 50 ms phase across fractional display frames, never replay
        // missed samples after a stall. A new peer cancels the lone-walker wait.
        next=(jump||period!==cadence||now-next>=cadence?now:next)+cadence
        period=cadence
        const chair=p.cafe?seats.indexOf(p.cafe):-1,d=ui.drink
        const seat=rides.seat,called=delivery(now),hull=seat?undefined:p.craft?.hull??called?.hull
        const at=called??(seat||hull?p:p.craft?.presence??p)
        const gone=idle?.still
        const canHost=managed&&canLead({fit:pace.fit(now),hidden:document.hidden,traffic:!!ui.traffic,ready:trafficReady,following:crowd.following,leading:hosting,paused:!!ui.paused,flying:!!p.craft?.flying,riding:!!seat})
        const state={...(canHost?{host:true as const}:{}),...(ui.nick&&(tabs||chatOn)?{nick:ui.nick}:{}),x:gone?awayPlace(at.x):at.x,z:gone?awayPlace(at.z):at.z,yaw:Math.atan2(Math.sin(at.yaw),Math.cos(at.yaw)),...carFields(p.drive&&!seat?wireModel(p.model,p.borrowed):-1,at.y,p.drive&&!seat?coatOf(p):0),
          ...(!p.drive&&!seat&&!hull?personFields(at.y,Math.atan2(Math.sin(at.yaw),Math.cos(at.yaw)),codeOfPerson(ownPerson())):{}),
          ...(p.drive&&!seat?{braking:p.braking,steer:Math.round(p.steer*1000)/1000,...(go?{go}:{}),...(p.skid>.05?{skid:Math.min(1,Math.round(p.skid*100)/100)}:{})}:{}),
          ...(p.ghost&&!seat?{ghost:true as const}:{}),
          ...(seat?seatFields({code:code(seat.name),place:seat.place}):hull?hullFields(hull):{}),
          ...(!seat&&!hull&&!p.drive&&chair<0?(p.swing?carousels.fields(p.swing):ui.pebble?.fields(performance.now())??ui.pastimes?.fields(performance.now())??carousels.fields()):{}),
          ...(chair>=0?{seat:chair,sip:(d?.sips??0)%1000,cheer:(d?.cheers??0)%1000}:{})}
        const key=JSON.stringify(state)
        // Resend a stationary pose occasionally in case the last sample was rate limited.
        // One repeat after stopping lets receivers zero their extrapolated velocity.
        still=key===previous?still+1:0
        if(jump||still<2||now-last>stillPeriod){
          // Position came from the frame clock. Variable CPU work before send
          // must not change the speed and yaw rate inferred on another screen.
          const pose:Pose={type:'pose',...state,...(go&&!tabs&&lag.ms?{lag:lag.ms}:{}),seq:++seq,jump,sent:Math.round(now)}
          if(tabs)tabs.pose(pose)
          else if(stream)motion=JSON.stringify(pose)
          else if(socket)post(socket,JSON.stringify(pose))
          jump=false
          latest=state
          previous=key
          last=now
        }
      }
      role(now)
      let count=0
      for(const [name,b] of bodies){
        if(b.ride||b.hull||b.ghost||b.model>=0&&actors.stale(name,now))continue
        const g=guests[count++]??={x:0,y:0,z:0,yaw:0,drive:false}
        const at=actors.place(name)??b
        g.x=at.x;g.y=at.y;g.z=at.z;g.yaw=b.yaw;g.drive=b.model>=0;g.speed=g.drive?actors.pace(name):0
      }
      guests.length=count
      crowd.guests(guests)
      // Pausing stops the local simulation. Let followers time out their host
      // and resume local traffic without dropping the player's connection.
      if(hosting&&trafficReady&&!ui.paused&&now-lastNpc>=200){
        lastNpc=now
        const npc=crowd.snapshot(++npcSeq,ui.player)
        if(tabs)tabs.npc(npc)
        else if(motion)motion+='\n'+JSON.stringify(npc)
        else if(socket&&ready(performance.now()))post(socket,JSON.stringify(npc))
      }
      if(motion&&socket)post(socket,motion)
      const {craft}=p
      const near=shown?draw(dt,now,visible):0
      solids.frame(shown?solidCars(now):[],name=>actors.solid(name,now),dt,ui.paused)
      telemetry?.crowd(near,bodies.size,actors.drawn())
      const places=rides.places
      // From inside, a passenger must not see their own head.
      if(p.drive)fillSeats(cars[p.model],cabin.on&&rides.seat?places.filter(n=>n!==rides.seat!.place):places)
      if(craft){
        craft.places=places
        craft.peers=actors.vessels
        // The berth is free only once its last keeper is off the list above.
        const own=craft.called
        for(const v of left)
          if(own&&contested&&v.kind==='heli'&&v.index===own.index){shownFrom=0;contested=false}
          else craft.park(v)
      }
      left.length=0
    }
  }
}

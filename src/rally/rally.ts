import {tr} from '../i18n.ts'
import {occupied} from '../spawnSlots.ts'
import {telemetry} from '../telemetry.ts'
import type {Controls} from '../control.ts'
import type {Player} from '../motion.ts'
import type {Deed} from '../pastimes/index.ts'
import {knock} from '../pastimes/thud.ts'
import type {Point} from '../types.ts'
import {RallyBox,text} from './box.ts'
import {card,faded,left,nameOf,type Button,type Here} from './card.ts'
import type {CheckpointField} from './checkpointField.ts'
import {Course} from './course.ts'
import {bays,centre,drivesIn,inSquare,sliding} from './drift.ts'
import {fast,Invites,near,type View} from './invite.ts'
import {full,open,phaseOf,readRally,type Act,type Kind,type Rally,type RallyEvent} from './plan.ts'

// The relay answers a request at once, so a longer silence is a failure.
const answerTime=2500
// Nearer checkpoints need no route on the map.
const walkable=60
type Links={
  send:(kind:Kind,act:Act)=>boolean
  // Another game has the player.
  busy:()=>boolean
  dismissFireworks:()=>boolean
  checkpoints?:CheckpointField
}

/** The player's side of a rally. The relay owns the state; this only shows it and asks. */
export class RallyPlay{
  private state?:Rally
  // The relay can run rallies. Solo, tabs and older relays cannot.
  private able=false
  private synced={server:0,local:0}
  private mine=0
  private course?:Course
  private asked?:{kind:Kind,act:Act,until:number}
  // The start time names a rally. A closed result stays closed.
  private hidden=0
  private joinedAt=0
  private goal?:Point
  private drawn=0
  private readonly invites=new Invites((step,view)=>this.tell(step,view))
  private readonly box:RallyBox
  private readonly row=document.createElement('button')
  constructor(private readonly ui:Controls,private readonly links:Links){
    this.box=new RallyBox(button=>this.press(button),ui.touch)
    this.row.id='roomRally'
    this.row.type='button'
    this.row.hidden=true
    this.row.onclick=()=>this.open()
    document.getElementById('roomTitle')?.after(this.row)
    const setting=document.createElement('label'),wish=document.createElement('select')
    wish.id='rallyInvites'
    wish.append(new Option(tr('Усі'),'all'),new Option(tr('Поруч'),'near'),new Option(tr('Вимкнено'),'off'))
    wish.value=this.invites.wish
    wish.onchange=()=>this.invites.keep(wish.value)
    setting.append(tr('Запрошення на події'),wish)
    document.getElementById('streetOption')?.after(setting)
    ui.atlas.rally=()=>this.onMap()
  }
  now(){return this.synced.server+Math.floor(performance.now()-this.synced.local)}
  private get joined(){return this.state?.place!==undefined}
  private get active(){
    const s=this.state
    return s&&s.over===undefined&&!faded(s,this.now())?s:undefined
  }
  /** The city gathers for a drift or runs it. Solo prompts in the square step aside. */
  get live(){return this.active?.kind==='drift'}
  /** This player is in the drift, so no other game may start there. */
  get taking(){return this.live&&this.joined}

  // Every connection starts here. The relay's word replaces everything known,
  // so a rally lost in a relay restart does not stay on the screen.
  welcome(able:boolean,now?:number,state?:unknown){
    const before=this.joined&&this.state?.over===undefined
    this.able=able&&now!==undefined
    this.asked=undefined
    if(now!==undefined)this.synced={server:now,local:performance.now()}
    const next=this.able?readRally(state):undefined
    if(next)this.take(next)
    else{
      if(before)this.tell('broken')
      this.drop()
      if(before)this.ui.toast(tr('Подія перервалася'))
    }
  }
  /** The player left the shared city, or the connection is down for now. */
  gone(reconnecting:boolean){
    this.able=false
    this.asked=undefined
    if(!reconnecting)this.drop()
  }
  receive(event:RallyEvent){
    if(event.type==='rally-wait'){
      this.asked=undefined
      const wait=event.until-this.now()
      if(wait<=0)return
      this.tell('refused','wait')
      this.ui.toast(tr('Це можна почати через ')+Math.ceil(wait/60_000)+tr(' хв'))
    }else if(event.type==='rally-clear'){
      if(this.asked?.act==='join')this.ui.toast(tr('Подія вже скінчилася'))
      this.asked=undefined
      this.drop()
    }else if(event.type==='rally-progress'){
      const s=this.state
      if(!s||event.starts!==s.starts||s.over!==undefined)return
      Object.assign(s,{people:event.people,rank:event.rank,lead:event.lead})
      this.mine=event.mine
      this.course?.take(event.taken??[])
    }else{
      const next=readRally(event)
      if(next)this.take(next)
    }
  }
  private take(next:Rally){
    const before=this.joined,same=this.state?.starts===next.starts,act=this.asked?.act,joined=next.place!==undefined
    const ended=next.over!==undefined&&this.state?.over===undefined&&same
    if(!same){
      this.mine=0
      this.course=next.kind==='checkpoints'?new Course():undefined
    }
    this.state=next
    if(next.mine!==undefined)this.mine=next.mine
    this.course?.take(next.taken??[])
    if(act==='leave'?!joined:joined)this.asked=undefined
    else if(act&&act!=='leave'){
      // Somebody else's news can arrive first. With a place left, our answer is still on its way.
      const late=!open(next,this.now())
      if(late||full(next)){
        this.asked=undefined
        this.tell('refused',late?'late':'full')
        this.ui.toast(late?tr('Записатися вже не можна'):tr('Усі місця зайняті'))
      }
    }
    if(joined&&next.over===undefined&&!(same&&before)){
      this.joinedAt=performance.now()
      this.invites.joined()
      if(act)this.tell(act)
      this.lead()
    }
    if(ended&&joined)this.tell('finish',next.rank===1?'won':'lost')
    if(!joined||next.over!==undefined)this.unmark()
  }
  private drop(){
    this.state=undefined
    this.course=undefined
    this.mine=0
    this.unmark()
    this.links.checkpoints?.show(undefined,this.ui.player)
  }
  // No names, places or addresses go out.
  private tell(step:string,detail=''){
    const s=this.state
    telemetry?.rally({kind:s?.kind??this.asked?.kind??'',step,detail},{people:s?.people??0,mine:this.mine,rank:s?.rank??0,lead:s?.lead?.[1]??0,
      seconds:this.joined?Math.round((performance.now()-this.joinedAt)/1000):0})
  }

  // The place of this rally for this player: the square, or the closest checkpoint.
  // The route keeps its checkpoint until someone takes it or another one is twice as close,
  // so the arrow does not swing between two of them.
  private place(){
    if(!this.course)return centre
    const {x,z}=this.ui.player,next=this.course.next(x,z),goal=this.leads?this.goal:undefined
    const far=(to:Point)=>Math.hypot(to[0]-x,to[1]-z)
    return goal&&next&&this.course.stands(goal)&&far(goal)<2*far(next)?goal:next
  }
  private lead(){
    const {atlas,player:p}=this.ui,to=this.place()
    if(!to||atlas.timed||(this.course?Math.hypot(to[0]-p.x,to[1]-p.z)<walkable:inSquare(p.x,p.z)))return
    atlas.goal=this.goal=to
  }
  // The route on the map is still the one set by joining.
  private get leads(){
    const now=this.ui.atlas.goal
    return !!this.goal&&!!now&&now[0]===this.goal[0]&&now[1]===this.goal[1]
  }
  // The player may have chosen another goal since. That one is not ours to remove.
  private unmark(){
    if(this.leads)this.ui.atlas.goal=undefined
    this.goal=undefined
  }
  private onMap(){
    const s=this.active
    if(!s)return
    const dots=this.joined&&this.course?this.course.points:[],mark=dots.length?undefined:this.place()
    return {title:nameOf(s.kind)+' · '+left(s,this.now()),joined:this.joined,dots,mark,open:()=>this.open()}
  }
  /** A tap on the event's marker on the map. A player standing there comes first. */
  tap(p:Point){
    const {atlas}=this.ui,event=atlas.person(p)?.peer?undefined:atlas.event(p)
    if(!event)return false
    document.querySelector<HTMLDialogElement>('#places')?.close()
    event.open()
    return true
  }
  /** Shows the whole card again, from the map or the list of players. */
  open(){
    if(!this.active)return
    this.invites.open()
    this.drawn=0
  }

  private ask(kind:Kind,act:Act){
    if(this.asked||!this.able)return
    this.asked={kind,act,until:performance.now()+answerTime}
    if(!this.links.send(kind,act))this.asked.until=0
  }
  private press(button:Button){
    const s=this.state
    if(!s)return
    if(button==='join')this.ask(s.kind,'join')
    else if(button==='leave'){
      this.tell('leave')
      this.ask(s.kind,'leave')
    }else if(button==='travel')this.travel()
    else if(s.over===undefined)this.invites.close(performance.now())
    else this.hidden=s.starts
    this.drawn=0
  }
  /** Key 9 presses the first button, key 0 the second. Returns whether the key did something.
   * The fireworks banner sits above the card and shares key 0 with it, so a visible banner goes first. */
  pressed(e:KeyboardEvent){
    const {dismissFireworks}=this.links
    const key=/^(?:Digit|Numpad)([09])$/.exec(e.code)?.[1]
    if(!key||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return false
    if(key==='9')return this.box.key(true)
    const banner=!!document.querySelector('#fireworkStatus:not([hidden])')
    return banner&&dismissFireworks()||this.box.key(false)||!banner&&dismissFireworks()
  }
  // Each member starts the search from their own bay, so arrivals spread out.
  private travel(){
    const {ui}=this
    ui.arrive?.(centre,tr('ТРЦ «Райдуга»'),()=>{
      const s=this.state,p=ui.player
      if(!s)return
      const others=[...ui.others?.()??[]],first=s.place??0
      for(let i=0;i<bays.length;i++){
        const bay=bays[(first+i)%bays.length]
        if(occupied(bay,others)||!p.free(bay.x,bay.z,true,bay.yaw))continue
        if(!p.drive)p.toggle('opening')
        Object.assign(p,{drive:true,x:bay.x,z:bay.z,yaw:bay.yaw,speed:0,pitch:-.035})
        p.y=p.world.ground(bay.x,bay.z,undefined,true)
        ui.mode()
        break
      }
    })
  }
  private driver(p:Player){
    return {x:p.x,z:p.z,model:p.drive&&!p.ride?p.model:-1,ghost:p.ghost,go:[p.speed,p.side,0,0] as [number,number,number,number]}
  }
  /** The action key in the square: the same for a keyboard, a finger and a gamepad. */
  deed(p:Player):Deed|undefined{
    if(!this.able||this.asked||this.links.busy()||Math.abs(p.speed)>3||!drivesIn(this.driver(p)))return
    const s=this.active,now=this.now()
    if(s){
      if(s.kind!=='drift'||this.joined||!open(s,now)||full(s))return
      return {label:tr('Взяти участь'),first:true,use:()=>this.ask('drift','join')}
    }
    return {label:tr('Покликати всіх на дрифт'),first:true,use:()=>this.ask('drift','start')}
  }
  /** The entry in the list of things to do. Undefined where no city can answer. */
  get checkpoints(){
    if(!this.able)return
    const s=this.active,on=s?.kind==='checkpoints'
    return {
      title:nameOf('checkpoints'),
      note:on?this.joined?tr('Ви берете участь'):open(s,this.now())?tr('Взяти участь　›'):tr('Записатися вже не можна'):tr('Покликати все місто　›'),
      use:()=>{if(!(on&&this.joined))this.ask('checkpoints',on?'join':'start')}
    }
  }

  frame(paused:boolean){
    const at=performance.now(),{ui}=this,p=ui.player
    p.contest=this.taking&&inSquare(p.x,p.z)
    this.collect(p,at,paused)
    if(at-this.drawn<100)return
    this.drawn=at
    if(this.asked&&at>=this.asked.until){
      this.tell('refused','silent')
      this.asked=undefined
      ui.toast(tr('Місто не відповіло. Спробуйте ще раз.'))
    }
    const s=this.state,now=this.now(),active=this.active
    this.row.hidden=!active
    if(active)text(this.row,nameOf(active.kind)+' · '+left(active,now)+(this.joined?'':'　›'))
    if(!s)return this.box.draw()
    if(faded(s,now))return this.drop()
    const busy=paused||this.links.busy()||ui.photo.active||ui.overlook.active||document.body.classList.contains('learning')||!!document.getElementById('loading')
    const to=this.place(),dx=(to?.[0]??0)-p.x,dz=(to?.[1]??0)-p.z,away=to&&Math.hypot(dx,dz)
    // Somebody took the checkpoint of the route, or a much closer one came up.
    if(this.course&&this.joined&&this.leads&&to!==this.goal)this.lead()
    let view:View|undefined
    if(!this.joined&&active)view=this.invites.look(s.starts,at,{near:s.kind==='drift'&&(away??Infinity)<near,fast:p.drive&&Math.abs(p.speed)>fast,busy,full:full(s)||!open(s,now)})
    const car=this.driver(p)
    const here:Here={
      view,drives:drivesIn(car),inside:inSquare(p.x,p.z),away,
      arrow:'↑↗→↘↓↙←↖'[Math.round((Math.atan2(dx,-dz)-p.yaw)*4/Math.PI)&7],
      slides:sliding(car),hidden:this.hidden===s.starts,touch:ui.touch,mine:this.mine,
      name:name=>ui.fireworkStarter?.(name)||tr('Гравець')
    }
    this.box.draw(busy?undefined:card(s,now,here),s.kind,this.leads)
  }
  // Every frame: a fast car passes a checkpoint in a few of them.
  private collect(p:Player,at:number,paused:boolean){
    const s=this.active,course=this.joined&&s?this.course:undefined
    this.links.checkpoints?.show(course,p)
    if(!course||!s||paused)return
    const count=course.step(p,at,!p.ghost&&phaseOf(s,this.now())==='running')
    if(!count)return
    knock('checkpoint',this.ui.audio)
    const to=this.place(),{atlas}=this.ui
    if(to&&Math.hypot(to[0]-p.x,to[1]-p.z)>walkable&&(this.leads||!atlas.goal))this.lead()
  }
}

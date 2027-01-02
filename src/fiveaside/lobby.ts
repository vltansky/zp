import type {Scene} from 'three'
import {arenaPoint,arenaTilt} from '../arenaPlan.ts'
import {closeMark} from '../cardKeys.ts'
import type {Controls} from '../control.ts'
import {icon} from '../controlIcons.ts'
import type {Job} from '../games/index.ts'
import type {Game} from '../games/types.ts'
import {tr} from '../i18n.ts'
import {arenaLocal} from '../matchday/guide.ts'
import type {Deed} from '../pastimes/index.ts'
import {text} from '../rally/box.ts'
import {Invites} from '../rally/invite.ts'
import {telemetry} from '../telemetry.ts'
import type {Act,InputRow} from './ask.ts'
import {mirror,type Mirror} from './mirror.ts'
import {pitch} from './rules.ts'
import {phases,seats,watchReach,type Status,type Tick} from './wire.ts'

// The sign-up for five-a-side on this page: the card, the way to the pitch, the
// start of the game for a player and the view for everybody else near it. The
// relay decides who plays and when (relay/football.js). docs/five-a-side.md.

export type Links={
  send(message:{type:'football-request',act:Act}|{type:'football-input',i:InputRow}):boolean
  /** Another game has the player. */
  busy():boolean
  play(get:()=>Promise<{job:Job;game:Game}>):Promise<void>
  scene:Scene
}
type Button='join'|'leave'|'hide'
const words:Record<Button,()=>string>={join:()=>tr('Записатися'),leave:()=>tr('Не гратиму'),hide:()=>tr('Сховати')}
const answerTime=2500
/** People far away are brought to the pitch this long before the start, in ms. */
const bring=9000
/** Beyond this the place is not loaded yet. */
const far=200
const clock=(ms:number)=>{const s=Math.ceil(Math.max(0,ms)/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}

export class Lobby{
  status?:Status
  /** The match as the relay tells it, for the player or for a spectator. */
  mirror?:Mirror
  playing=false
  /** Matches finished on this page. */
  matches=0
  readonly ui:Controls
  private able=false
  private readonly links:Links
  private offset=0
  private asked?:{act:Act,until:number}
  private drawn=0
  private brought=0
  private entered=0
  private cheered=0
  private cheers=0
  private watch?:import('./watch.ts').Watch
  private loading=false
  private watched=0
  private main?:Button
  private side?:Button
  /** How my last match ended. */
  ended?:{round:number,score:[number,number],tally:Mirror['tally'],people:number}
  private readonly invites=new Invites((step,view)=>{this.tell(step,view)})
  private readonly box=document.createElement('section')
  private readonly title=document.createElement('b')
  private readonly detail=document.createElement('small')
  private readonly go=document.createElement('button')
  private readonly cross=document.createElement('button')
  constructor(ui:Controls,links:Links){
    this.ui=ui;this.links=links
    this.box.id='fiveCard';this.box.className='newsCard';this.box.hidden=true;this.box.setAttribute('role','timer')
    this.go.className='go';this.cross.className='x'
    this.go.type=this.cross.type='button'
    this.go.onclick=()=>{this.press(this.main)}
    this.cross.onclick=()=>{this.press(this.side)}
    const lines=document.createElement('span')
    lines.append(this.detail,this.title)
    this.box.innerHTML=icon('star')
    this.box.append(lines,this.go,this.cross)
    document.getElementById('news')!.prepend(this.box)
    window.addEventListener('pagehide',()=>this.report())
  }
  /** The relay's clock. */
  now(){return Date.now()+this.offset}
  get joined(){return this.status?.queue!==undefined||this.status?.seat!==undefined}
  name(name:string){return this.ui.fireworkStarter?.(name)||tr('Гравець')}

  /** Every connection starts here. No state means that this relay has no football. */
  welcome(state?:Status){
    const before=this.joined
    this.able=!!state
    this.asked=undefined
    this.mirror?.reset()
    if(state)this.receive(state)
    else this.status=undefined
    if(before&&!this.joined){
      this.tell('lost','relay')
      if(!this.playing)this.ui.toast(tr('Запис перервався. Запишіться ще раз.'))
    }
  }
  gone(reconnecting:boolean){
    this.able=false
    this.asked=undefined
    if(!reconnecting)this.status=undefined
  }
  receive(event:Status|Tick){
    if(event.type==='football-tick'){
      if(event.round!==this.status?.round)return
      // A player's messages carry their own part, a spectator's do not.
      if(!!event.a!==(this.status.seat!==undefined))return
      if(!this.mirror)this.mirror=mirror(this.status.seat)
      this.mirror.take(event,performance.now())
      if(event.a&&phases[event.p]==='full')this.ended={round:event.round,score:event.s,tally:this.mirror.tally,people:this.status.people.length}
      return
    }
    const old=this.status,act=this.asked?.act
    this.status=event
    this.offset=event.now-Date.now()
    if(old?.round!==event.round||old.seat!==event.seat)this.mirror=undefined
    const was=!!old&&(old.queue!==undefined||old.seat!==undefined)
    if(act==='join'&&this.joined||act==='leave'&&!this.joined)this.asked=undefined
    if(this.joined&&!was){
      this.invites.joined()
      if(act==='join')this.tell('join',event.phase==='playing'?event.seat===undefined?'queue':'late':event.queue===0&&event.waiting===1?'first':'gathering')
    }
    if(event.lost)this.tell('lost',event.lost)
  }
  /** One step of a player, with numbers of the match where there is one. No names or places go out. */
  tell(step:string,detail='',size:Record<string,number>={}){
    const s=this.status
    telemetry?.football(step,detail,{people:s?.people.length??0,queue:s?.waiting??0,matches:this.matches,...size})
  }
  ask(act:'join'|'leave'){
    if(this.asked||!this.able)return
    this.asked={act,until:performance.now()+answerTime}
    if(!this.links.send({type:'football-request',act}))this.asked.until=0
  }
  steer(i:InputRow){return this.links.send({type:'football-input',i})}
  private press(button?:Button){
    if(!button)return
    if(button==='hide')this.invites.close(performance.now())
    else{
      if(button==='leave')this.tell('leave',this.status?.phase??'')
      this.ask(button)
    }
    this.drawn=0
  }
  /** Keys 9, 0 and Backspace, before the card of a city event gets them. */
  pressed(e:KeyboardEvent){
    if(this.box.hidden||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return false
    const button=/^(?:Digit|Numpad)9$/.test(e.code)?this.main:/^(?:Digit|Numpad)0$/.test(e.code)?this.side:undefined
    if(!button)return false
    this.press(button)
    return true
  }
  /** What the action key offers by the pitch. Undefined without a relay: then bots are the only company. */
  deed(beside:boolean):{deed?:Deed}|undefined{
    const s=this.status
    if(!this.able||!s)return
    // From the stands one cheers. Beside the pitch a free place comes first.
    if(s.phase==='playing'&&s.seat===undefined&&!(beside&&s.free&&!this.joined))return {deed:{label:tr('Підтримати!'),first:true,use:()=>this.cheer()}}
    if(this.joined||this.asked)return {}
    return {deed:{label:s.phase==='playing'&&s.free?tr('Вийти на поле'):tr('Записатися на 5 на 5'),first:true,use:()=>this.ask('join')}}
  }
  /** The entry in the list of things to do, from anywhere in the city. */
  get offer(){
    const s=this.status
    if(!this.able||!s)return
    return {title:tr('5 на 5'),note:this.joined?tr('Ви записані'):s.phase==='idle'||s.phase==='over'?tr('Покликати всіх на матч　›'):tr('Записатися')+'　›',use:()=>{if(!this.joined)this.ask('join')}}
  }
  private cheer(){
    const now=performance.now(),{ui}=this
    if(now-this.cheered<1500)return
    this.cheered=now
    this.cheers++
    this.links.send({type:'football-request',act:'cheer'})
    this.watch?.roar(1)
    ui.gesture.start('wave',ui.player,now)
  }

  frame(paused:boolean,dt:number){
    const at=performance.now(),s=this.status,{ui}=this,p=ui.player
    if(!s)return this.hide()
    const [u,v]=arenaLocal(p.x,p.z),off=Math.hypot(u,v),live=s.phase==='playing'
    if(live&&s.seat!==undefined&&!this.playing)this.enter(off)
    else if(s.phase==='gathering'&&s.queue!==undefined&&s.queue<seats&&s.starts-this.now()<bring&&off>far&&this.brought!==s.round){
      this.brought=s.round
      this.bring(Number(s.queue))
    }
    const watches=live&&s.seat===undefined&&!this.playing&&off<watchReach
    if(watches){
      this.keepOff(u,v)
      if(this.mirror)this.show(dt)
    }else if(this.watch){this.report();this.watch.dispose();this.watch=undefined}
    if(at-this.drawn<100)return
    this.drawn=at
    if(this.asked&&at>=this.asked.until){
      this.tell('refused','silent')
      this.asked=undefined
      ui.toast(tr('Місто не відповіло. Спробуйте ще раз.'))
    }
    this.draw(s,at,off,paused||this.links.busy()||ui.photo.active||ui.overlook.active||document.body.classList.contains('learning')||!!document.getElementById('loading'))
  }
  private bring(place:number,then=()=>{}){
    this.ui.arrive?.(arenaPoint(-36.5,(place-4)*1.4),tr('Славутич-Арена'),then,arenaPoint(0,0))
  }
  /** My place is ready: into the game, from wherever I am. */
  private enter(off:number){
    const at=performance.now(),s=this.status!,{links}=this
    if(at-this.entered<3000)return
    this.entered=at
    if(links.busy()){
      this.tell('refused','busy')
      this.ui.toast(tr('Матч почався, але ви зайняті іншим завданням'))
      links.send({type:'football-request',act:'leave'})
      return
    }
    if(off>far&&this.brought!==s.round){
      this.brought=s.round
      return this.bring(s.seat!)
    }
    this.watch?.dispose();this.watch=undefined
    const pastimes=this.ui.pastimes
    if(pastimes)void links.play(()=>import('./onlineRun.ts').then(m=>m.onlineGame(this,pastimes)))
  }
  private show(dt:number){
    this.watched+=dt
    if(this.watch)return this.watch.frame(this.mirror!,dt)
    if(this.loading||!this.ui.pastimes)return
    this.loading=true
    const pastimes=this.ui.pastimes
    void import('./watch.ts').then(m=>{if(!this.playing)this.watch=m.watch(this,this.links.scene,pastimes)})
      .catch(error=>{telemetry?.fault('games',error)}).finally(()=>{this.loading=false})
  }
  /** One summary of what a spectator saw. */
  private report(){
    if(this.watched>=5)this.tell('watch','',{seconds:Math.round(this.watched),cheers:this.cheers})
    this.watched=this.cheers=0
  }
  /** Only the players are on the pitch. */
  private keepOff(u:number,v:number){
    const p=this.ui.player,wide=pitch.side+1.4,long=pitch.half+2
    if(Math.abs(u)>=wide||Math.abs(v)>=long||p.craft?.flying)return
    // The shorter way out, and the ends only when already close to them.
    const end=long-Math.abs(v)<wide-Math.abs(u)
    ;[p.x,p.z]=arenaPoint(end?u:Math.sign(u||1)*wide,end?Math.sign(v||1)*long:v)
    p.speed*=.5
  }

  private draw(s:Status,at:number,off:number,busy:boolean){
    const now=this.now(),near=off<watchReach,people=s.phase==='gathering'?Math.min(seats,s.waiting):s.people.length
    const rest=clock(s.phase==='gathering'?s.starts-now:(s.left??0)*1000),signed=tr('Записалися: ')+people+tr(' з ')+seats
    let title='',detail='',main:Button|undefined,side:Button|undefined
    if(busy||this.playing||s.seat!==undefined)return this.hide()
    if(s.queue!==undefined){
      side='leave'
      if(s.phase==='gathering'&&s.queue<seats){title=tr('Ви в грі · ')+rest;detail=signed+(off>far?tr(' · Перенесемо на поле'):'')}
      else{title=tr('Ви в черзі: ')+(s.queue+1);detail=s.phase==='playing'?tr('До кінця матчу ')+rest:signed}
    }else if(s.phase==='gathering'||s.phase==='playing'&&near){
      // The player's own wish about invitations, as for the other events of the city.
      const wish=(document.getElementById('rallyInvites') as HTMLSelectElement|null)?.value
      if(wish==='all'||wish==='near'||wish==='off')this.invites.wish=wish
      const p=this.ui.player,view=this.invites.look(s.round,at,{near,fast:p.drive&&Math.abs(p.speed)>17,busy,full:false})
      if(!view)return this.hide()
      main='join';side='hide'
      if(s.phase==='gathering'){title=tr('5 на 5')+' · '+rest;detail=signed}
      else{title=tr('5 на 5')+' · '+(s.score??[0,0]).join('–');detail=tr('До кінця матчу ')+rest+(s.free?tr(' · Вільних місць: ')+s.free:'')}
    }else return this.hide()
    text(this.title,title);text(this.detail,detail)
    this.button(this.go,this.main=main,'<kbd>9</kbd>')
    this.button(this.cross,this.side=side,closeMark(this.ui.touch),true)
    this.box.hidden=false
  }
  private button(node:HTMLButtonElement,button:Button|undefined,mark:string,cross=false){
    node.hidden=!button
    if(!button||node.dataset.act===button)return
    node.dataset.act=button
    if(cross)node.title=node.ariaLabel=words[button]()
    node.innerHTML=cross?mark:(this.ui.touch?'':mark)+words[button]()
  }
  private hide(){if(!this.box.hidden)this.box.hidden=true;this.main=this.side=undefined}
}
/** Facing the pitch from the touchline. */
export const facing=Math.PI/2-arenaTilt

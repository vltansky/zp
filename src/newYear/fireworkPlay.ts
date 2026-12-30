import {atSleigh} from './gifts.ts'
import {midnightCity} from './midnight.ts'
import * as T from 'three'
import {skyGlow} from './skyGlow.ts'
import {winter} from '../season.ts'
import {tr} from '../i18n.ts'
import type {Controls} from '../control.ts'
import type {Player} from '../motion.ts'
import type {Deed} from '../pastimes/index.ts'
import {afoot} from '../pastimes/solid.ts'
import {fireworkSound} from './fireworkSound.ts'
import {fireworkScene} from './fireworkScene.ts'
import {cooldown,countdown,launchChoice,launchReach,launchStand,kyivMidnight,midnightDuration,midnightWindow,overlapsMidnight,readFireworks,showDuration,type Fireworks} from './showPlan.ts'

const [standX,standZ]=launchStand,[photoX,photoZ]=atSleigh(0,1.5)

export class FireworkPlay{
  private readonly city:ReturnType<typeof midnightCity>
  private show?:Fireworks
  private joined=false
  private pending=0
  private requestedWinter=false
  private temporaryWinter=false
  private intro=12
  private readonly hint=document.createElement('div')
  private next=0
  private label=''
  private heard=0
  private midnight=false
  private prepared=false
  private notice=0
  private announced=false
  get gathering(){return this.joined||this.now()>=this.midnightAt-300_000&&this.now()<this.midnightAt}
  get looking(){return this.joined&&!!this.show&&this.now()>=this.show.starts-1200}
  get manualWinter(){return this.temporaryWinter&&!this.midnight}
  private synced?:{server:number;local:number}
  private picture?:ReturnType<typeof fireworkScene>
  private readonly status=document.createElement('div')
  constructor(private readonly ui:Controls,private readonly scene:T.Scene,private readonly send:()=>boolean,private readonly midnightAt=kyivMidnight){
    this.city=midnightCity(scene)
    this.status.id='fireworkStatus'
    this.status.setAttribute('role','timer')
    this.status.hidden=true
    this.hint.id='fireworkHint'
    this.hint.hidden=true
    this.hint.setAttribute('role','status')
    document.getElementById('ui')!.append(this.status,this.hint)
  }
  private welcomed=false
  welcome(){
    // A reconnect during play should not keep bringing the banner back.
    if(!this.welcomed)this.intro=12
    this.welcomed=true
  }
  sync(server:number){
    if(Number.isSafeInteger(server)&&server>0)this.synced={server,local:performance.now()}
  }
  now(){
    return this.synced?this.synced.server+Math.floor(performance.now()-this.synced.local):Date.now()
  }
  /** Run before the paused-frame shortcut as well as during play. */
  schedule(now=this.now()){
    const until=this.midnightAt-now
    if(until<=300_000&&until>countdown&&!this.announced){
      this.announced=true
      this.notice=16
    }
    if(until<=60_000&&until>-midnightDuration&&!this.prepared){
      this.prepared=true
      this.ui.sky.prepareNewYear()
      this.prepare().preload()
    }
    const active=midnightWindow(now,this.midnightAt)
    if(active===this.midnight)return active||!!(this.temporaryWinter&&this.show&&now<this.show.starts+showDuration)
    this.temporaryWinter=false
    this.midnight=active
    this.pending=0
    this.show=active?{type:'fireworks',starts:this.midnightAt,name:'Kyiv'}:undefined
    this.joined=false
    this.heard=0
    if(active)this.join()
    else{
      if(this.picture)this.picture.sky.visible=false
      this.status.hidden=true
      this.label=''
    }
    return active
  }
  offer(event:unknown,mine:boolean,tabs=false){
    const now=this.now(),show=readFireworks(event,now)
    if(!show||this.midnight||overlapsMidnight(show.starts))return
    const asked=this.pending>now
    this.pending=0
    if(this.show&&now<this.show.starts+showDuration){
      if(!tabs||now>=this.show.starts||Math.abs(show.starts-this.show.starts)>1800)return
      // Concurrent tab requests converge on the earliest start, then the same sender.
      if(show.starts>this.show.starts||show.starts===this.show.starts&&show.name>=this.show.name){
        if(mine||asked)this.join()
        return
      }
    }
    const joined=this.joined&&!!this.show&&now<this.show.starts
    if(!joined)this.temporaryWinter=asked&&this.requestedWinter
    this.show=show
    this.next=show.starts+showDuration+cooldown
    this.joined=false
    this.heard=0
    if(mine||asked||joined)this.join()
  }
  private join(){
    if(this.joined)return
    this.joined=true
    this.prepare()
  }
  private prepare(){
    if(!this.picture){
      this.picture=fireworkScene()
      this.scene.add(this.picture.sky)
    }
    return this.picture
  }
  private start(p:Player,snow=false){
    const now=this.now()
    if(!afoot(p)||Math.hypot(p.x-standX,p.z-standZ)>launchReach||now<this.next||now<this.pending||this.midnight||overlapsMidnight(now+countdown))return
    this.requestedWinter=snow
    this.pending=now+2500
    if(!this.send())this.offer({type:'fireworks',starts:now+countdown,name:'solo'},true)
  }
  deed(p:Player):Deed|undefined{
    if(!afoot(p)||this.midnight)return
    const now=this.now()
    if(this.show&&!this.joined&&now<this.show.starts)
      return {label:tr('Долучитися до салюту'),first:true,use:()=>{
        if(this.show&&this.now()<this.show.starts)this.join()
      }}
    if(now>=this.next&&now>=this.pending&&!overlapsMidnight(now+countdown)&&Math.hypot(p.x-standX,p.z-standZ)<=launchReach){
      const choice=launchChoice(winter,this.ui.sky.light)
      const alternate=choice==='ready'?undefined:{
        label:choice==='night'?tr('Уночі'):choice==='winter'?tr('Узимку'):tr('Зимової ночі'),use:()=>this.start(p,true)
      }
      return {label:alternate?tr('Без змін'):tr('Запустити салют'),alternate,first:true,use:()=>this.start(p)}
    }
  }
  private guide(paused:boolean,dt:number){
    const p=this.ui.player
    let title='',detail=''
    // One line at a time: a new player finishes the driving lesson first.
    const learning=document.body.classList.contains('learning')
    if(!paused&&!learning&&!this.midnight&&!this.show&&!this.pending&&!this.ui.photo.active&&!document.getElementById('loading')){
      const dx=standX-p.x,dz=standZ-p.z,d=Math.hypot(dx,dz)
      if(this.notice>0&&this.now()<this.midnightAt){
        this.notice-=dt
        title=tr('Опівночі за Києвом — новорічний салют!')
        detail=tr('Зимова ніч увімкнеться автоматично.')
      }else if(d<=launchReach&&afoot(p)){
        this.intro=0
        const choice=launchChoice(winter,this.ui.sky.light)
        const left=Math.ceil((this.next-this.now())/1000)
        if(left>0)title=tr('Наступний салют через {n} с').replace('{n}',String(left))
        else if(choice==='ready'&&!overlapsMidnight(this.now()+countdown))title=tr('Салют на площі Фестивальній')
        else if(!overlapsMidnight(this.now()+countdown)){
          title=choice==='night'?tr('Перейти на ніч для салюту?'):choice==='winter'?tr('Увімкнути зиму для салюту?'):tr('Запустити салют зимової ночі?')
          detail=tr('Після салюту ваші налаштування повернуться.')
        }
      }else if(d<95&&Math.hypot(p.x-photoX,p.z-photoZ)>6){
        const angle=Math.atan2(dx,-dz)-p.yaw
        const arrow='↑↗→↘↓↙←↖'[Math.round(angle*4/Math.PI)&7]
        title=tr('Пульт салюту')+'  '+arrow+' '+Math.round(d)+tr(' м')
        detail=p.drive?tr('Вийдіть з авто біля ялинки.'):tr('Підійдіть до жовтої кнопки біля ялинки.')
      }else if(d>=95&&this.intro>0){
        // Count readable gameplay time, excluding loading, menus and tab suspension.
        this.intro-=dt
        title=tr('Салют на площі Фестивальній')
        detail=this.ui.touch?tr('На мапі виберіть ялинку. Салют запускає жовта кнопка.'):tr('Мапа (M) → До ялинки (F) → Жовта кнопка')
      }
    }
    const text=title+(detail?'\n'+detail:'')
    if(text!==this.hint.textContent){
      this.hint.textContent=text
      this.hint.hidden=!title
    }
  }
  light?:{colour:T.Color;strength:number}
  frame(paused:boolean,eye:T.Vector3,dt:number){
    this.city((this.now()-this.midnightAt)/1000,eye,this.ui.audio)
    this.guide(paused,dt)
    this.light=undefined
    skyGlow.shellLight.value.w=0
    if(!this.show&&!this.pending)return
    const now=this.now()
    if(this.pending&&now>=this.pending){
      this.pending=0
      this.ui.toast(tr('Салют не запустився. Спробуйте ще раз.'))
    }
    if(!this.show)return
    const duration=this.midnight?midnightDuration:showDuration
    const remaining=this.show.starts-now,playing=remaining<=0&&remaining>-duration&&this.joined
    const sky=this.picture?.sky
    const covered=paused&&!this.midnight
    if(sky)sky.visible=playing&&!covered
    if(playing&&this.picture){
      const time=-remaining/1000,bursts=this.midnight?this.picture.midnightBursts:this.picture.bursts
      const flash=this.picture.frame(time,eye,this.ui.sky.light,this.ui.sky.calm,this.midnight)
      while(this.heard<bursts.length&&time>=bursts[this.heard]){
        if(!covered&&time-bursts[this.heard]<.28)fireworkSound(this.ui.audio,this.heard)
        this.heard++
      }
      if(!covered)this.light=flash
      else skyGlow.shellLight.value.w=0
    }
    const seconds=Math.ceil(remaining/1000)
    const timer=remaining>0?tr('Салют за {n} с').replace('{n}',String(seconds)):''
    let label=''
    if(!covered&&(remaining>0||playing&&remaining>-6000)){
      if(this.midnight)label=timer||tr('З Новим роком, Запоріжжя!')
      else{
        const id=this.show.name
        const name=id==='solo'?this.ui.nick||tr('Ви'):this.ui.fireworkStarter?.(id)??id
        label=(timer?timer+' · ':'')+tr('Автор салюту — {name}').replace('{name}',()=>name)
      }
    }
    if(label!==this.label){
      this.label=label
      this.status.textContent=label
      this.status.hidden=!label
    }
    if(remaining<=-duration){
      this.temporaryWinter=false
      this.show=undefined
      this.joined=false
    }
  }
}

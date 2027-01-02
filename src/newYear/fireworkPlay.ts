import {atSleigh} from './gifts.ts'
import {midnightCity} from './midnight.ts'
import * as T from 'three'
import {skyGlow} from './skyGlow.ts'
import {winter} from '../season.ts'
import {tr} from '../i18n.ts'
import {town} from '../towns.ts'
import type {Controls} from '../control.ts'
import type {Player} from '../motion.ts'
import type {Deed} from '../pastimes/index.ts'
import {afoot} from '../pastimes/solid.ts'
import {fireworkSound} from './fireworkSound.ts'
import {fireworkScene} from './fireworkScene.ts'
import {clearView,clockLeft,cooldown,countdown,festivalTree,fireworkFalloff,galas,invitation,launchChoice,launchReach,launchStand,launcherCooldown,nextGala,overlapsGala,readFireworks,roomCooldown,showDuration,type Fireworks,type Gala} from './showPlan.ts'

const [standX,standZ]=launchStand,[treeX,treeZ]=festivalTree.at,[photoX,photoZ]=atSleigh(0,1.5)
const fullFalloff={sound:1,flash:1}

function waitLabel(ms:number){
  return tr('Наступний салют через {t}').replace('{t}',clockLeft(ms))
}

export class FireworkPlay{
  private readonly city:ReturnType<typeof midnightCity>
  private show?:Fireworks
  private hidden=false
  private pending=0
  private requestedWinter=false
  private temporaryWinter=false
  private intro=12
  // Seconds of play: the invitation stays for 20 and returns after a quarter of an hour.
  private invited=0
  private readonly hint=document.createElement('div')
  private hintText=''
  private loadingGone=false
  private lastShowEnd=0
  private lastOwnEnd=0
  private lastAuthor=''
  private serverWait=0
  private bannerUntil=0
  private label=''
  private dismissShown=false
  private heard=0
  private gala?:Gala
  private notice=0
  private announced?:Gala
  get gathering(){
    const now=this.now(),next=nextGala(now,this.plan)
    return !this.hidden&&!!this.show||!!next&&now>=next.starts-300_000&&now<next.starts
  }
  get looking(){return !this.hidden&&!!this.show&&this.now()>=this.show.starts-1200}
  get manualWinter(){return this.temporaryWinter&&!this.gala}
  private synced?:{server:number;local:number}
  private picture?:ReturnType<typeof fireworkScene>
  private readonly status=document.createElement('div')
  private readonly statusText=document.createElement('span')
  private readonly dismissBtn=document.createElement('button')
  constructor(private readonly ui:Controls,private readonly scene:T.Scene,private readonly send:()=>boolean,private readonly plan:readonly Gala[]=galas){
    this.city=midnightCity(scene)
    this.status.id='fireworkStatus'
    this.status.setAttribute('role','timer')
    this.status.hidden=true
    this.dismissBtn.type='button'
    this.dismissBtn.className='firework-dismiss'
    this.dismissBtn.innerHTML='<kbd>0</kbd> '+tr('Сховати')
    this.dismissBtn.onclick=()=>this.dismiss()
    this.status.append(this.statusText,this.dismissBtn)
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
  private nextLaunch(){
    const shared=this.ui.roomSize>1
    const roomWait=this.lastShowEnd?this.lastShowEnd+(shared?roomCooldown:cooldown):0
    const ownWait=shared&&this.lastOwnEnd?this.lastOwnEnd+launcherCooldown:0
    return Math.max(roomWait,ownWait,shared?this.serverWait:0)
  }
  wait(until:number){
    this.pending=0
    const left=until-this.now()
    if(Number.isSafeInteger(until)&&left>0){
      this.serverWait=Math.max(this.serverWait,until)
      this.ui.toast(waitLabel(left))
    }
  }
  dismiss(){
    const now=this.now()
    if(this.hidden||!this.show||now>=this.show.starts+(this.gala?.duration??showDuration))return false
    this.hidden=true
    if(this.picture)this.picture.sky.visible=false
    this.light=undefined
    skyGlow.shellLight.value.w=0
    this.label=''
    this.dismissShown=false
    this.status.hidden=true
    this.ui.toast(tr('Салюти приховано на цю сесію'))
    return true
  }
  /** Run before the paused-frame shortcut as well as during play. */
  schedule(now=this.now()){
    // Whoever hid the fireworks is spared the rehearsal, not the New Year.
    let next=nextGala(now,this.plan)
    if(next?.kind==='rehearsal'&&this.hidden)next=undefined
    const until=next?next.starts-now:Infinity
    if(until<=300_000&&until>countdown&&this.announced!==next){
      this.announced=next
      this.notice=16
    }
    if(next&&until<=60_000){
      this.ui.sky.prepareNewYear()
      this.prepare().preload(next.kind)
    }
    const gala=until<=countdown?next:undefined,active=!!gala
    if(gala===this.gala)return active||!!(this.temporaryWinter&&this.show&&now<this.show.starts+showDuration)
    this.temporaryWinter=false
    this.gala=gala
    if(active)this.hidden=false
    this.pending=0
    this.show=gala?{type:'fireworks',starts:gala.starts,name:'Kyiv'}:undefined
    this.bannerUntil=gala?gala.starts+6000:0
    this.heard=0
    if(active)this.prepare()
    else{
      if(this.picture)this.picture.sky.visible=false
      this.status.hidden=true
      this.label=''
      this.dismissShown=false
    }
    return active
  }
  offer(event:unknown,mine:boolean,tabs=false){
    const now=this.now(),show=readFireworks(event,now)
    if(!show||this.gala||overlapsGala(show.starts))return
    const asked=this.pending>now
    this.pending=0
    if(this.show&&now<this.show.starts+showDuration){
      if(!tabs||now>=this.show.starts||Math.abs(show.starts-this.show.starts)>1800)return
      // Concurrent tab requests converge on the earliest start, then the same sender.
      if(show.starts>this.show.starts||show.starts===this.show.starts&&show.name>=this.show.name)return
    }
    this.temporaryWinter=asked&&this.requestedWinter
    if(mine||asked)this.hidden=false
    this.show=show
    this.lastShowEnd=show.starts+showDuration
    this.lastAuthor=show.name
    if(mine||asked)this.lastOwnEnd=show.starts+showDuration
    this.bannerUntil=Math.max(show.starts+6000,now+6000)
    this.heard=0
    if(!this.hidden)this.prepare()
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
    if(!afoot(p)||Math.hypot(p.x-standX,p.z-standZ)>launchReach||now<this.nextLaunch()||now<this.pending||this.gala||overlapsGala(now+countdown))return
    this.requestedWinter=snow
    this.pending=now+2500
    if(!this.send())this.offer({type:'fireworks',starts:now+countdown,name:'solo'},true)
  }
  deed(p:Player):Deed|undefined{
    if(!afoot(p)||this.gala)return
    const now=this.now()
    if(now>=this.nextLaunch()&&now>=this.pending&&!overlapsGala(now+countdown)&&Math.hypot(p.x-standX,p.z-standZ)<=launchReach){
      const choice=launchChoice(winter,this.ui.sky.light)
      const alternate=choice==='ready'?undefined:{
        label:choice==='night'?tr('Уночі'):choice==='winter'?tr('Узимку'):tr('Зимової ночі'),use:()=>this.start(p,true)
      }
      return {label:alternate?tr('Без змін'):tr('Запустити салют'),alternate,first:true,use:()=>this.start(p)}
    }
  }
  private credit(id:string){
    const name=!id?'':id==='solo'?this.ui.nick||tr('Ви'):this.ui.fireworkStarter?.(id)??id
    return name&&tr('Автор салюту — {name}').replace('{name}',()=>name)
  }
  private guide(paused:boolean,dt:number){
    const p=this.ui.player
    let title='',detail=''
    // One line at a time: a new player finishes the driving lesson first.
    const learning=document.body.classList.contains('learning')
    if(!this.loadingGone&&!document.getElementById('loading'))this.loadingGone=true
    // The square and its launcher stand only on the home map.
    if(!town&&!paused&&!learning&&!this.gala&&!this.pending&&!this.ui.photo.active&&this.loadingGone){
      const dx=standX-p.x,dz=standZ-p.z,d=Math.hypot(dx,dz),now=this.now(),left=this.nextLaunch()-now,party=invitation(now,this.plan)
      if((this.invited+=dt)>900)this.invited=0
      if(this.show){
        // Whoever walks up while someone else's show runs learns when the button is free.
        // The banner above already names the author at first.
        if(d<=12&&left>0){
          title=waitLabel(left)
          if(this.status.hidden)detail=this.credit(this.lastAuthor)
        }
      }else if(this.notice>0&&this.announced&&this.now()<this.announced.starts){
        this.notice-=dt
        const rehearsal=this.announced.kind==='rehearsal'
        title=rehearsal?tr('О 23:00 за Києвом — репетиція салюту!'):tr('Опівночі за Києвом — новорічний салют!')
        detail=rehearsal?tr('Великий салют — опівночі.'):tr('Зимова ніч увімкнеться автоматично.')
      }else if(d<=launchReach&&afoot(p)){
        this.intro=0
        const choice=launchChoice(winter,this.ui.sky.light)
        if(overlapsGala(Math.max(now,now+left)+countdown))title=tr('Далі — спільний салют для всього міста')
        else if(left>0){
          title=waitLabel(left)
          detail=this.credit(this.lastAuthor)
        }else if(choice==='ready'){
          title=tr('Можна запускати салют!')
          detail=tr('Його побачить усе місто.')
        }else{
          title=choice==='night'?tr('Перейти на ніч для салюту?'):choice==='winter'?tr('Увімкнути зиму для салюту?'):tr('Запустити салют зимової ночі?')
          detail=tr('Після салюту ваші налаштування повернуться.')
        }
      }else if(party&&this.invited<20){
        title=tr('🎆 Сьогодні салют на Фестивальній!')
        detail=party==='rehearsal'?tr('О 23:00 репетиція, о 00:00 великий новорічний салют.'):tr('О 00:00 великий новорічний салют.')
        detail+='\n'+tr('Збираємось біля ялинки!')
      }else if(d<95&&Math.hypot(p.x-photoX,p.z-photoZ)>6){
        const angle=Math.atan2(dx,-dz)-p.yaw
        const arrow='↑↗→↘↓↙←↖'[Math.round(angle*4/Math.PI)&7]
        title=tr('Пульт салюту')+'  '+arrow+' '+Math.round(d)+tr(' м')
        detail=left>0?waitLabel(left):p.drive?tr('Вийдіть з авто біля ялинки.'):tr('Підійдіть до жовтої кнопки біля ялинки.')
      }else if(d>=95&&this.intro>0){
        // Count readable gameplay time, excluding loading, menus and tab suspension.
        this.intro-=dt
        title=tr('Салют на площі Фестивальній')
        detail=this.ui.touch?tr('На мапі виберіть ялинку. Салют запускає жовта кнопка.'):tr('Мапа (M) → До ялинки (F) → Жовта кнопка')
      }
    }
    const text=title+(detail?'\n'+detail:'')
    if(text!==this.hintText){
      this.hintText=text
      this.hint.textContent=text
      this.hint.hidden=!title
    }
  }
  light?:{colour:T.Color;strength:number}
  frame(paused:boolean,eye:T.Vector3,dt:number){
    const now=this.now()
    this.city(this.gala??nextGala(now,this.plan),now,eye,this.ui.audio,this.hidden)
    this.guide(paused,dt)
    this.light=undefined
    skyGlow.shellLight.value.w=0
    if(!this.show&&!this.pending)return
    if(this.pending&&now>=this.pending){
      this.pending=0
      this.ui.toast(tr('Салют не запустився. Спробуйте ще раз.'))
    }
    if(!this.show)return
    const duration=this.gala?.duration??showDuration
    const active=!this.hidden
    const remaining=this.show.starts-now,playing=remaining<=0&&remaining>-duration&&active
    const covered=paused&&!this.gala
    if(playing&&!this.picture)this.prepare()
    const sky=this.picture?.sky
    if(sky)sky.visible=playing&&!covered
    if(playing&&this.picture){
      const time=-remaining/1000,bursts=this.gala?this.picture.galaBursts[this.gala.kind]:this.picture.bursts
      const falloff=this.gala?fullFalloff:fireworkFalloff(Math.hypot(eye.x-treeX,eye.z-treeZ))
      const flash=this.picture.frame(time,eye,this.ui.sky.light,this.ui.sky.calm,this.gala?.kind,falloff.flash,clearView(eye,this.ui.player.yaw))
      while(this.heard<bursts.length&&time>=bursts[this.heard]){
        if(!covered&&time-bursts[this.heard]<.28)fireworkSound(this.ui.audio,this.heard,falloff.sound)
        this.heard++
      }
      if(!covered)this.light=flash
      else skyGlow.shellLight.value.w=0
    }
    const seconds=Math.ceil(remaining/1000)
    const timer=remaining>0?tr('Салют за {n} с').replace('{n}',String(seconds)):''
    let label=''
    if(!town&&!covered&&!this.ui.photo.active&&active&&(remaining>0||playing&&now<this.bannerUntil)){
      if(this.gala)label=this.gala.kind==='rehearsal'?(timer||tr('Репетиція салюту'))+' · '+tr('Великий салют — опівночі.'):timer||tr('З Новим роком, Запоріжжя!')
      else{
        label=(timer?timer+' · ':'')+(this.credit(this.show.name)||tr('Салют на площі Фестивальній'))
      }
    }
    const showDismiss=!!label
    if(label!==this.label||showDismiss!==this.dismissShown){
      this.label=label
      this.dismissShown=showDismiss
      this.statusText.textContent=label
      this.dismissBtn.hidden=!showDismiss
      this.status.hidden=!label
    }
    if(remaining<=-duration){
      this.temporaryWinter=false
      this.show=undefined
    }
  }
}

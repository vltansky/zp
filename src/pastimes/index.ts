import * as T from 'three'
import {clamp} from '../geography.ts'
import {tr} from '../i18n.ts'
import {winter} from '../season.ts'
import type {Controls} from '../control.ts'
import type {FootTraffic} from '../footTraffic.ts'
import type {Player} from '../motion.ts'
import type {Pose} from '../cityWire.ts'
import type {Hitting} from './solid.ts'
import {Snowballs,hitBody,type Snowball} from './snowball.ts'
import {snowScene} from './snowScene.ts'
import {Ball,ballSeat,type Touch} from './ball.ts'
import {courtsNear} from './courts.ts'
import {afoot} from './solid.ts'
import {knock,type Knock} from './thud.ts'
import {bump} from '../stumble.ts'
import type {Thrown} from '../stoneArm.ts'
import {Yard} from './yardPlay.ts'
import {Angler} from './fishPlay.ts'
import {driveDialog} from './driveDialog.ts'
import {DriveOrder} from './driveOrder.ts'
import {Coffee} from './coffee.ts'
import {changes} from './wallet.ts'
import {dress} from './ownLook.ts'
import {gestureFields} from '../gesture.ts'

const noises:Record<Touch,Knock>={bounce:'bounce',wall:'bounce',post:'metal',net:'net',rim:'rim',goal:'net',basket:'net'}

/** What the action key does here. `hold` measures strength until the release. */
export type Deed={alternate?:{label:string;use():void};/** Replaces the strength of a hold on the bar under the crosshair. */charge?:number;label:string;hold?:boolean;first?:boolean;beat?:boolean;score?(power:number):string;use(power:number,now:number):void}
type Surroundings={carAt(x:number,z:number,y:number):import('../traffic.ts').Motorist|undefined;party?:ReturnType<typeof import('../newYear/festival.ts').festival>;fireworks(p:Player):Deed|undefined;fair?:{readonly inHand:{game:Thrown;thing:T.Object3D}|undefined;deed(p:Player):Deed|undefined};foot:FootTraffic;still:Hitting;traffic(x:number,y:number,z:number):boolean;compile(g:T.Object3D):Promise<unknown>
  /** The player's cars, once the street has taken its copies of them. */
  cars():readonly T.Object3D[]|undefined}

// Small things to do on foot. The action key asks here once the older offers
// (a seat, a stone, a talk) have passed. Meshes are built on first use.
export class Pastimes{
  readonly group=new T.Group()
  temporarySnow=false
  readonly snow=new Snowballs()
  private deed?:Deed
  private held?:{id:string|number;start:number;label:string}
  private scene?:ReturnType<typeof snowScene>
  private ready=false
  private smeared=0
  readonly balls=new Map<string,Ball>()
  private ballScene?:Awaited<ReturnType<typeof ballPicture>>
  private asked=false
  readonly yard:Yard
  readonly angler:Angler
  private readonly driveOrder:DriveOrder
  private readonly coffee:Coffee
  private dressed=0
  private surveyed={x:Infinity,z:Infinity}
  private readonly ui:Controls
  private readonly around:Surroundings
  constructor(ui:Controls,around:Surroundings){
    this.ui=ui;this.around=around
    this.group.name='pastimes'
    ui.pastimes=this
    this.yard=new Yard(ui,this.group,around.compile)
    this.angler=new Angler(ui,this.group,around.compile)
    this.driveOrder=new DriveOrder(message=>ui.toast(message,4800),choose=>{ui.release();driveDialog(choose)})
    this.coffee=new Coffee(ui)
  }
  get holding(){return this.held?.id}
  /** What the right hand shows, for stoneArm.ts. */
  get inHand(){
    const {snow,yard}=this
    if(snow.holding!==undefined||snow.gesture<.48)return {game:snow,thing:'snow' as const}
    return this.around.fair?.inHand??this.angler.inHand??yard.inHand
  }
  charge(now:number){return this.deed?.charge!==undefined?this.deed.charge:this.held?clamp((now-this.held.start)/900,0,1):0}
  /** Asked by the hud several times a second. */
  /** The pitch a match has taken over: its free ball is put away. */
  closed?:string
  /** A lazily loaded feature's own offer, asked first (the ?matchday flag). */
  extra?:(p:Player)=>Deed|undefined
  look(p:Player):Deed|undefined{
    this.deed=this.extra?.(p)??this.driveOrder.deed(p)??this.around.fair?.deed(p)??this.around.fireworks(p)??this.angler.deed(p)??this.coffee.deed(p)??this.yard.deed(p)??this.ballDeed(p)??((winter||this.temporarySnow)&&this.snow.ready(p)?{label:tr('Кинути сніжку'),hold:true,
      use:(power,now)=>{
        if(!this.snow.throw(p,power,now))return
        this.build()
        knock('throw',this.ui.audio)
      }}:undefined)
    if(this.held&&this.held.label!==this.deed?.label)this.cancel()
    return this.deed
  }
  private ballDeed(p:Player):Deed|undefined{
    if(!afoot(p))return
    for(const ball of this.balls.values())if(ball.near(p)){
      const basket=ball.court.kind==='basket'
      return {label:basket?tr('Кинути м’яч'):tr('Ударити м’яч'),hold:true,first:true,use:(power,now)=>{
        if(basket)ball.shoot(p,power,now)
        else ball.kick(p,power,now)
        knock(basket?'throw':'kick',this.ui.audio,0,.5+power)
      }}
    }
  }
  begin(id:string|number,now:number){
    if(this.held||!this.deed?.hold)return false
    this.held={id,start:now,label:this.deed.label}
    if(this.deed.label===tr('Кинути сніжку'))this.snow.begin(id,now)
    if(this.deed.beat)this.yard.begin(id,now)
    return true
  }
  /** False when this key was not holding anything. */
  finish(id:string|number,now:number){
    if(this.held?.id!==id)return false
    const power=this.charge(now),deed=this.deed
    this.cancel()
    deed?.use(power,now)
    return true
  }
  /** A tap, a pad button or a screen reader: a middling throw. */
  tap(now:number){this.deed?.use(.35,now)}
  /** Puts the ball of a pitch away for a match, or everything back after it. */
  close(court?:string){
    this.closed=court
    if(court)this.balls.delete(court)
    this.surveyed.x=Infinity
  }
  cancel(){this.held=undefined;this.snow.cancel();this.yard.cancel()}
  fields(now:number){
    const p=this.ui.player,snow=this.snow.fields(now)
    if(snow)return snow
    let mine:Ball|undefined
    for(const b of this.balls.values())if(b.owner==='me'&&(!mine||b.since>mine.since))mine=b
    // A festive hat must not hide a moving ball or a goal from the other player.
    const pose=mine?.fields(p,p.world.ground(mine.x,mine.z,mine.y),now)
    return mine&&pose&&(!mine.resting||mine.secondsLeft(now))?pose:gestureFields(this.ui.gesture.move,this.around.party?.fields())??pose
  }
  receive(name:string,p:Pose){
    // Others may play in winter. Their snowballs stay out of a summer city (#1366).
    if(winter||this.temporarySnow)this.snow.receive(name,p,this.ui.player)
    const id=ballSeat(p)
    if(id===undefined)return
    let near:Ball|undefined,best=90
    for(const b of this.balls.values()){
      const d=Math.hypot(b.court.p[0]-p.x,b.court.p[1]-p.z)
      if(b.id===id&&d<best){best=d;near=b}
    }
    const now=performance.now()
    if(near?.receive(name,p,(x,z,y)=>this.ui.player.world.ground(x,z,y),now))this.goal(near,now)
  }
  private goal(ball:Ball,now:number){
    ball.court.display?.get(this.ui.player.world)?.(ball.score[0],ball.score[1])
    const seconds=ball.secondsLeft(now)
    this.ui.toast(tr('Гол! {score} · М’яч повернеться в центр через {n} с').replace('{score}',ball.score.join('–')).replace('{n}',String(seconds)),seconds*1000)
  }
  leave(name:string){this.snow.leave(name)}
  clear(){this.snow.clear()}
  private build(){
    if(this.scene)return
    this.scene=snowScene()
    void this.around.compile(this.scene.mesh).catch(error=>console.warn('snowball material',error))
      .finally(()=>{this.group.add(this.scene!.mesh);this.ready=true})
  }
  frame(dt:number,now:number,cam:T.Camera){
    const {snow,ui}=this
    snow.tick(dt)
    this.yard.frame(dt,cam)
    this.angler.frame(dt,cam,ui.sky.hour)
    this.coffee.frame(dt)
    if(this.dressed!==changes()){
      const cars=this.around.cars()
      if(cars){this.dressed=changes();dress(cars)}
    }
    this.roll(dt,now)
    if(snow.flying.length)this.build()
    if(!this.scene||!this.ready||!snow.flying.length&&!this.scene.busy&&!this.scene.mesh.visible)return
    for(const b of snow.flying)this.fly(b,dt,now)
    for(let i=snow.flying.length;i--;)if(snow.flying[i].gone)snow.flying.splice(i,1)
    this.scene.frame(dt,snow.flying)
  }
  private roll(dt:number,now:number){
    const {player:p,audio}=this.ui,{still,foot,traffic}=this.around,w=p.world
    if(Math.hypot(p.x-this.surveyed.x,p.z-this.surveyed.z)>15){
      this.surveyed={x:p.x,z:p.z}
      this.yard.survey(w,p.x,p.z)
      this.angler.survey(w,p.x,p.z)
      this.coffee.survey(w,p.x,p.z)
      const near=courtsNear(w,p.x,p.z),ids=new Set(near.map(c=>c.id))
      for(const c of near)if(c.id!==this.closed&&!this.balls.has(c.id))this.balls.set(c.id,new Ball(c,w))
      for(const [id,b] of this.balls)if(!ids.has(id)&&Math.hypot(b.x-p.x,b.z-p.z)>110){
        if(b.score[0]||b.score[1])b.court.display?.get(w)?.(0,0)
        this.balls.delete(id)
      }
    }
    if(!this.balls.size&&!this.ballScene)return
    if(!this.asked){
      this.asked=true
      void ballPicture().then(async made=>{
        made.frame(this.balls.values(),p)
        await this.around.compile(made.group).catch(error=>console.warn('ball material',error))
        this.ballScene=made;this.group.add(made.group)
      })
    }
    const walking=afoot(p),s=Math.sin(p.yaw),c=Math.cos(p.yaw)
    for(const b of this.balls.values()){
      if(walking&&b.dribble(p,p.speed*s+p.side*c,p.side*s-p.speed*c,now))knock('bounce',audio,0,.35)
      b.step(still,dt,now,(what,power)=>{
        knock(noises[what],audio,Math.hypot(b.x-p.x,b.z-p.z),power)
        if(what==='goal')this.goal(b,now)
        if(what==='basket'&&b.owner==='me')this.ui.toast(tr('Точно в кільце!'),1800)
      },(x,y,z)=>{
        const victim=hitBody({x,y,z},foot.people)
        const pace=Math.hypot(b.vx,b.vz)
        if(victim&&pace>4)bump(victim,b.vx/pace,b.vz/pace)
        return !!victim||traffic(x,y,z)
      })
    }
    this.ballScene?.frame(this.balls.values(),p)
  }
  private fly(b:Snowball,dt:number,now:number){
    const {foot,still,traffic}=this.around,{player:p,audio}=this.ui
    let victim:typeof foot.people[number]|undefined,me=false
    let anchor:(()=>{x:number;y:number;z:number;yaw:number})|undefined
    const hit=b.step(still,dt,()=>{
      victim=hitBody(b,foot.people)
      if(victim)return 'body'
      if(!b.mine&&!p.drive&&!p.trip&&hitBody(b,[p])){me=true;return 'body'}
      if(!b.mine&&p.drive&&b.y>p.y&&b.y<p.y+1.85){
        const dx=b.x-p.x,dz=b.z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw)
        if(Math.abs(dx*c+dz*s)<.9&&Math.abs(dx*s-dz*c)<2.15){anchor=()=>p;return 'car'}
      }
      if(b.age>.12){
        for(const g of foot.guests){
          const dx=b.x-g.x,dz=b.z-g.z,h=b.y-g.y
          if(h<0||h>1.85||Math.abs(dx)>3||Math.abs(dz)>3)continue
          const c=Math.cos(g.yaw),s=Math.sin(g.yaw)
          if(g.drive?Math.abs(dx*c+dz*s)<.9&&Math.abs(dx*s-dz*c)<2.15:dx*dx+dz*dz<.1){
            anchor=()=>g
            return g.drive?'car':'body'
          }
        }
      }
      if(traffic(b.x,b.y,b.z)){
        const car=this.around.carAt(b.x,b.z,b.y)
        if(car)anchor=()=>({x:car.x,z:car.z,y:car.y??p.world.ground(car.x,car.z),yaw:Math.atan2(car.u,-car.v)})
        return 'car'
      }
    })
    if(!hit)return
    const far=Math.hypot(p.x-hit.x,p.z-hit.z)
    const person=victim
    if(person)anchor=()=>({x:person.x,y:person.y,z:person.z,yaw:-person.heading})
    if(me)anchor=()=>p
    this.scene!.hit(hit,p.world.ground(hit.x,hit.z,hit.y),anchor)
    if(hit.what!=='water')knock(hit.what==='car'?'metal':'snow',audio,far,hit.speed/18)
    if(victim)bump(victim,-hit.nx,-hit.nz)
    if(me)this.smear(now)
    if(b.mine&&hit.what==='body'){
      // Only local pedestrians reply. A guest speaks for themselves.
      if(!person)this.ui.toast(tr('Влучно!'),1200)
      else{
        const height=(hit.y-person.y)/person.scale
        this.ui.toast(height<.5?tr('«А черевики ж тільки висохли!»'):
          height<1.3?tr('«Один-нуль на твою користь!»'):tr('«Бр-р-р! Просто за комір!»'),2200)
      }
    }
  }
  /** Snow in the face: a white rim that melts within three seconds. */
  private smear(now:number){
    if(now-this.smeared<400)return
    this.smeared=now
    const e=document.createElement('div')
    e.className='snowFace'
    e.onanimationend=()=>e.remove()
    document.body.append(e)
    this.ui.toast(tr('У вас влучили сніжкою!'),1600)
  }
}
const ballPicture=()=>import('./ballScene.ts').then(m=>m.ballScene())

import type * as T from 'three'
import type {World} from '../geography.ts'
import {decimal,tr} from '../i18n.ts'
import type {Controls} from '../control.ts'
import type {Player} from '../motion.ts'
import {winter} from '../season.ts'
import type {Thrown} from '../stoneArm.ts'
import type {Deed} from './index.ts'
import {banks,waterAhead} from './banks.ts'
import {telemetry} from '../telemetry.ts'
import {catchSteps} from './catchSteps.ts'
import {Cast,boot,kinds,nightWater,weight} from './fishing.ts'
import {best,record} from './records.ts'
import {afoot} from './solid.ts'
import {knock} from './thud.ts'
import {owns} from './wallet.ts'

type Scene=ReturnType<typeof import('./fishScene.ts').fishScene>

export class Angler{
  private cast?:Cast
  private from={x:0,y:0,z:0,yaw:0}
  private surface=0
  private scene?:Scene
  private stands?:T.Group
  private asked=false
  private readonly steps=catchSteps(step=>telemetry?.used('catch',step))
  private near?:typeof banks[number]
  private readonly holding:Thrown={holding:'rod',gesture:1,power:0,charge:()=>this.cast?.stage==='fight'?.4+.6*this.cast.tension:.35}
  private readonly ui:Controls
  private readonly group:T.Group
  private readonly compile:(g:T.Object3D)=>Promise<unknown>
  constructor(ui:Controls,group:T.Group,compile:(g:T.Object3D)=>Promise<unknown>){
    this.ui=ui;this.group=group;this.compile=compile
  }
  get inHand(){if(this.cast?.active&&this.scene)return {game:this.holding,thing:this.scene.rod}}
  get busy(){return !!this.cast?.active}
  survey(w:World,x:number,z:number){
    const close=banks.some(b=>Math.hypot(b.p[0]-x,b.p[1]-z)<130)
    if(this.stands)this.stands.visible=close
    if(this.asked||!close&&!(owns('rod')&&w.near(x,z).water.length))return
    this.asked=true
    void import('./fishScene.ts').then(async m=>{
      const scene=m.fishScene(),stands=scene.stands(banks.map(b=>({x:b.p[0],y:w.ground(...b.p),z:b.p[1],yaw:b.yaw*Math.PI/180})))
      scene.group.visible=true
      await Promise.all([this.compile(scene.group),this.compile(stands)]).catch(error=>console.warn('fishing material',error))
      scene.group.visible=false
      this.group.add(scene.group,stands);this.stands=stands;this.scene=scene
    },()=>{this.asked=false})
  }
  deed(p:Player):Deed|undefined{
    const c=this.cast
    if(c?.active){
      if(c.stage==='fight')return {label:tr('Тягнути'),hold:true,first:true,charge:c.tension,use(){},
        score:()=>tr('Натяг ')+Math.round(c.tension*100)+'% · '+Math.ceil(c.far)+tr(' м')}
      return {label:tr('Підсікти'),first:true,score:()=>c.stage==='bite'?tr('Клює!'):tr('Чекайте на поклювку'),
        use:()=>this.tell(c.strike())}
    }
    if(!this.scene||!afoot(p)||Math.abs(p.vertical)>.05)return
    this.near=banks.find(b=>Math.hypot(b.p[0]-p.x,b.p[1]-p.z)<2.6)
    // Away from the borrowed rods a stone still skips. The own rod asks for
    // a longer look at the water, so both stay in reach.
    if(!this.near&&!(owns('rod')&&p.pitch>-.05))return
    if(!waterAhead(p,8))return
    this.steps.shown()
    return {label:tr('Закинути вудку'),hold:true,first:true,use:power=>this.throwLine(p,power),
      alternate:{label:tr('Книга улову'),use:()=>{
        if(this.ui.openFinds)this.ui.openFinds('catch')
        else this.ui.toast(tr('Ще мить: місто завантажується'))
      }}}
  }
  private throwLine(p:Player,power:number){
    const far=waterAhead(p,6+16*power)
    if(!far)return
    this.from={x:p.x,y:p.y,z:p.z,yaw:p.yaw}
    this.surface=p.world.height(p.x+Math.sin(p.yaw)*far,p.z-Math.cos(p.yaw)*far)
    this.cast=new Cast(owns('rod'));this.cast.cast(far)
    this.steps.cast()
    knock('throw',this.ui.audio)
    if(!best('fish'))this.ui.toast(tr('Поплавець пірнув — підсікайте. Далі тягніть і відпускайте, щоб не обірвати'),5200)
  }
  private tell(news:ReturnType<Cast['step']>){
    if(!news)return
    const {ui}=this
    ui.last=0
    if(news==='snapped'||news==='off')this.steps.lost()
    if(news==='splash'||news==='bite'){knock('snow',ui.audio,this.cast!.far*.5,.5);this.scene?.splash()}
    else if(news==='hooked')knock('throw',ui.audio)
    else if(news==='early')ui.toast(tr('Зарано, риба ще не клювала'),1800)
    else if(news==='missed')ui.toast(tr('Наживку з’їли. Чекаємо далі'),1800)
    else if(news==='snapped')ui.toast(tr('Обрив! Давайте рибі походити'),2400)
    else if(news==='off')ui.toast(tr('Зійшла'),1800)
    else this.land()
  }
  private land(){
    const {kind,grams}=this.cast!.hooked!
    this.scene?.show(kind.id,grams);this.scene?.splash()
    knock('snow',this.ui.audio,0,.7)
    if(kind===boot){this.ui.toast(tr('Гумовий чобіт. Хтось шукає пару'),3200);return}
    record('fish',best('fish')+1)
    this.steps.landed(!best('fish-'+kind.id))
    const fresh=record('fish-'+kind.id,grams),seen=kinds.filter(k=>best('fish-'+k.id)).length
    this.ui.toast(kind.name+' · '+weight(grams,decimal)+(fresh?tr(' · Новий рекорд!'):tr(' · Рекорд ')+weight(best('fish-'+kind.id),decimal))+tr(' · Видів ')+seen+tr(' з ')+kinds.length,4200)
  }
  frame(dt:number,cam:T.Camera,hour:number){
    const c=this.cast,p=this.ui.player
    if(!c?.active){this.scene?.hold(cam,afoot(p)?dt:99);return}
    if(!afoot(p)||Math.hypot(p.x-this.from.x,p.z-this.from.z)>2.4){c.reel();this.ui.last=0;return}
    c.pulling=this.ui.pastimes?.holding!==undefined
    this.tell(c.step(dt,{winter,night:nightWater(hour)}))
    this.scene?.frame(c,this.from,this.from.yaw,this.surface,dt)
  }
}

import type * as T from 'three'
import {clamp,type World} from '../geography.ts'
import {tr} from '../i18n.ts'
import type {Controls} from '../control.ts'
import type {Player} from '../motion.ts'
import type {Thrown} from '../stoneArm.ts'
import type {Deed} from './index.ts'
import {PullUps} from './pullups.ts'
import {best,record} from './records.ts'
import {afoot} from './solid.ts'
import {knock} from './thud.ts'
import {bar,Carpet,fromSpot,hasRug,toSpot,yardOffer,yardSpots,type YardSpot} from './yard.ts'

type Scene=ReturnType<typeof import('./yardScene.ts').yardScene>
// Neighbours of the yard. The names are invented.
const rivals=[tr('Петрович'),tr('Дядя Толя'),tr('Баба Зіна'),tr('Михалич'),tr('Дід Степан')]

/** Beating a carpet, pull-ups and dominoes on the things the yards already have. */
export class Yard{
  private spots:YardSpot[]=[]
  private readonly carpets=new Map<string,Carpet>()
  private hang?:{spot:YardSpot;pull:PullUps;grip:NonNullable<Player['grip']>;floor:number}
  private scene?:Scene
  private asked=false
  private sitting=false
  private blow?:{spot:YardSpot;power:number;left:number}
  private readonly beat:Thrown&{since:number}={holding:undefined,gesture:1,power:0,since:0,charge(now){return this.holding===undefined?0:clamp((now-this.since)/900,0,1)}}
  private readonly ui:Controls
  private readonly group:T.Group
  private readonly compile:(g:T.Object3D)=>Promise<unknown>
  constructor(ui:Controls,group:T.Group,compile:(g:T.Object3D)=>Promise<unknown>){
    this.ui=ui;this.group=group;this.compile=compile
  }
  get inHand(){
    if(this.scene&&(this.beat.holding!==undefined||this.beat.gesture<.48))return {game:this.beat,thing:this.scene.tool}
  }
  survey(w:World,x:number,z:number){
    this.spots=yardSpots(w,x,z)
    if(!this.asked&&this.spots.some(s=>s.kind==='rug'&&Math.hypot(s.p[0]-x,s.p[1]-z)<25)){
      this.asked=true
      void import('./yardScene.ts').then(async m=>{
        const scene=m.yardScene(w)
        await this.compile(scene.group).catch(error=>console.warn('carpet material',error))
        this.group.add(scene.group);this.scene=scene
      },()=>{this.asked=false})
    }
  }
  deed(p:Player):Deed|undefined{
    if(this.hang){
      const {pull}=this.hang
      return {label:tr('Підтягнутися'),hold:true,first:true,charge:pull.strength,use(){},
        score:()=>tr('Підтягувань ')+pull.count+tr(' · Сила ')+Math.round(pull.strength*100)+'%'}
    }
    if(!afoot(p)||this.sitting)return
    const spot=yardOffer(this.spots,p)
    if(spot?.kind==='bars')return {label:tr('Повиснути на турніку'),first:true,use:()=>this.grab(p,spot)}
    if(spot?.kind==='domino')return {label:tr('Зіграти в доміно'),first:true,use:()=>void this.play(spot)}
    if(spot?.kind!=='rug'||!this.scene)return
    if(!hasRug(spot)&&this.scene.hung!==spot.id)
      return {label:tr('Повісити килим'),first:true,use:()=>{this.scene!.hang(spot);this.carpets.delete(spot.id);knock('rug',this.ui.audio,0,.3)}}
    const carpet=this.carpets.get(spot.id)
    if(carpet&&!carpet.dust)return
    return {label:tr('Вибити килим'),hold:true,first:true,beat:true,
      score:()=>tr('Пилу ')+Math.round((carpet?.dust??1)*100)+'%',
      use:power=>{
        if(this.blow)return
        this.beat.gesture=0;this.beat.power=power
        this.blow={spot,power,left:.1}
      }}
  }
  begin(id:string|number,now:number){
    if(!this.scene||this.blow)return
    this.beat.holding=id;this.beat.since=now
  }
  cancel(){this.beat.holding=undefined}
  private grab(p:Player,spot:YardSpot){
    const [u,v]=toSpot(spot,p.x,p.z),[x,z]=fromSpot(spot,clamp(u,bar.left+.3,bar.right-.3),0)
    const floor=p.world.height(...spot.p)
    // Turn to the bar from the side the player came from.
    const [a,b]=fromSpot(spot,0,v>0?-1:1)
    p.yaw=Math.atan2(a-spot.p[0],spot.p[1]-b);p.pitch=.12
    this.hang={spot,floor,pull:new PullUps(),grip:p.grip={x,z,y:floor+.3,left:false}}
    knock('metal',this.ui.audio,0,.25)
    this.ui.toast(this.ui.touch?tr('Тримайте кнопку — вгору, відпустіть — вниз. Крок — зіскочити'):tr('Тримайте E — вгору, відпустіть — вниз. Крок — зіскочити'),4200)
  }
  private async play(spot:YardSpot){
    this.sitting=true
    const {dominoDesk}=await import('./dominoDesk.ts').finally(()=>{this.sitting=false})
    const {ui}=this
    if(ui.paused||!afoot(ui.player))return
    this.sitting=true
    if(document.pointerLockElement)document.exitPointerLock()
    ui.release();ui.paused=true
    dominoDesk({who:rivals[spot.seed%rivals.length],
      record(won){
        if(won)record('domino',best('domino')+1)
        return best('domino')
      },
      knock:power=>knock('wood',ui.audio,0,power),
      close:()=>{this.sitting=false;ui.paused=!!document.querySelector('dialog[open]');ui.last=0}})
  }
  frame(dt:number,cam:T.Camera){
    const {ui}=this,p=ui.player
    if(this.hang)this.swing(dt,p)
    this.beat.gesture+=dt
    if(this.blow&&(this.blow.left-=dt)<=0)this.land(this.blow,p)
    this.scene?.frame(dt,cam)
  }
  private swing(dt:number,p:Player){
    const {pull,grip,floor}=this.hang!
    if(p.grip!==grip||p.drive){this.hang=undefined;if(p.grip===grip)p.grip=undefined;return}
    // The shared hold of the action key is the pull.
    pull.pulling=this.ui.pastimes?.holding!==undefined
    if(pull.step(dt))knock('metal',this.ui.audio,0,.12)
    // Eyes hang below the bar and end just over it.
    grip.y=floor+.3+pull.height*.5
    if(!grip.left&&!pull.done)return
    p.grip=undefined;this.hang=undefined
    if(!pull.count){if(pull.done)this.ui.toast(tr('Руки не тримають'),1800);return}
    const fresh=record('pullups',pull.count)
    this.ui.toast(tr('Підтягувань: ')+pull.count+(fresh?tr(' · Новий рекорд!'):tr(' · Рекорд ')+best('pullups')),3000)
  }
  private land({spot,power}:NonNullable<Yard['blow']>,p:Player){
    this.blow=undefined
    const carpet=this.carpets.get(spot.id)??new Carpet(),[u,v]=toSpot(spot,p.x,p.z)
    this.carpets.set(spot.id,carpet)
    const cloud=carpet.hit(power)
    this.scene!.hit(spot,clamp(u*.5,-.5,.5),1.05,Math.sign(v)||1,cloud,power)
    knock('rug',this.ui.audio,0,.35+.65*power)
    if(!carpet.dust)this.ui.toast(tr('Килим чистий! Ударів: ')+carpet.blows,2600)
  }
}


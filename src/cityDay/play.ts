import * as T from 'three'
import {wind} from '../breeze.ts'
import type {Controls} from '../control.ts'
import type {FootTraffic} from '../footTraffic.ts'
import {random} from '../geography.ts'
import {tr} from '../i18n.ts'
import type {Player} from '../motion.ts'
import type {Deed} from '../pastimes/index.ts'
import {afoot} from '../pastimes/solid.ts'
import type {Thrown} from '../stoneArm.ts'
import {carried,type Carried} from './goods.ts'
import {offers,slideAt,slideTime,type Offer,type Ware} from './offers.ts'
import {slide,spot,stands} from './plan.ts'
import {fairSound} from './sound.ts'

// Things to do at the fair, all on the action key: taste what the stalls offer,
// take shashlik off the grill, carry a balloon and let it go, give flowers
// away, go down the bouncy slide and dance at the stage. Nothing costs money.
const eat=tr('Відкусити')
const lean:Partial<Record<Carried,[number,number,number]>>={skewer:[-.5,0,.5],flowers:[-.25,0,.15],apple:[0,.6,0]}

const colours=[0xf2c81e,0x2b66c8,0xc8342c,0xe58ab0,0x3f9a55]
type Balloon={group:T.Group;ball:T.Mesh;string:T.Mesh;v:T.Vector3;free?:number}

export class FairPlay{
  private readonly places=offers()
  private held?:{ware?:Ware;thing:T.Object3D;left:number;balloon?:Balloon}
  private readonly flying:Balloon[]=[]
  private readonly things=new Map<string,Promise<T.Object3D>>()
  private chewing=0
  private coming=false
  private readonly r=random(Math.floor(performance.now()))
  private readonly holding:Thrown={holding:'fair',gesture:1,power:0,charge:()=>.35}
  private readonly sound=fairSound()
  private readonly stage=(()=>{const s=stands.find(s=>s.kind==='stage')!;return {...spot('river',s.s,s.out-s.depth-4),at:spot('river',s.s,s.out)}})()
  private readonly castle=spot(slide.side,slide.s,slide.out)
  private readonly ui:Controls
  private readonly group:T.Group
  private readonly foot:FootTraffic
  private readonly compile:(g:T.Object3D)=>Promise<unknown>
  constructor(ui:Controls,group:T.Group,foot:FootTraffic,compile:(g:T.Object3D)=>Promise<unknown>){
    this.ui=ui;this.group=group;this.foot=foot;this.compile=compile
  }
  get inHand(){return this.held&&{game:this.holding,thing:this.held.thing}}
  deed(p:Player):Deed|undefined{
    if(!afoot(p)||p.ride||Math.abs(p.vertical)>.1)return
    const held=this.held
    if(held?.balloon)return {label:tr('Відпустити кульку'),first:true,use:()=>this.release()}
    if(held?.ware?.bites)return {label:held.ware.eat??eat,first:true,use:()=>this.bite()}
    if(held?.ware){
      const back=()=>{this.drop();this.ui.toast(held.ware!.what==='flowers'?tr('Ви повернули квіти продавцю'):tr('Ви обережно поклали річ на місце'))}
      const friend=held.ware.what==='flowers'?this.neighbour(p):undefined
      if(friend)return {label:tr('Подарувати квіти'),first:true,alternate:{label:tr('Покласти назад'),use:back},use:()=>{
        friend.heading=Math.atan2(p.x-friend.x,p.z-friend.z)
        this.drop()
        this.ui.toast([tr('«Ой, це мені? Дякую!»'),tr('«Які гарні! Зі святом вас!»'),tr('«Оце так настрій, дякую!»')][friend.seed%3],3200)
      }}
      return {label:tr('Покласти назад'),first:true,use:back}
    }
    if(this.coming)return
    let near:Offer|undefined,best=Infinity
    for(const o of this.places){const d=Math.hypot(o.x-p.x,o.z-p.z);if(d<o.reach&&d<best){best=d;near=o}}
    const balloon={label:tr('Узяти кульку'),use:()=>this.takeBalloon()}
    if(near?.ware){const ware=near.ware;return {label:ware.take,first:true,alternate:near.balloons?balloon:undefined,use:()=>this.take(ware)}}
    if(near?.balloons)return {...balloon,first:true}
    const foot=this.fromCastle(slideAt(0))
    if(Math.hypot(foot.x-p.x,foot.z-p.z)<2.6)return {label:tr('З’їхати з гірки'),first:true,use:()=>this.slide(p)}
    if(Math.hypot(this.stage.x-p.x,this.stage.z-p.z)<7&&!this.ui.gesture.move)return {label:tr('Танцювати'),first:true,use:(_,now)=>{this.ui.gesture.start('dance',p,now)}}
  }
  private neighbour(p:Player){
    let best:FootTraffic['cast'][number]|undefined,d=2.1
    for(const w of this.foot.cast){const e=Math.hypot(w.x-p.x,w.z-p.z);if(e<d&&!w.seated){d=e;best=w}}
    return best
  }
  private thing(what:Carried|'string'){
    let made=this.things.get(what)
    if(!made){
      made=(what==='string'?Promise.resolve(new T.Mesh(new T.CylinderGeometry(.002,.002,.05,5),new T.MeshStandardMaterial({color:0xe8e6de}))):carried(what)).then(async mesh=>{
        const tilt=what!=='string'&&lean[what]
        mesh.userData.tilt=new T.Euler(...(tilt||[0,0,0]) as [number,number,number])
        mesh.castShadow=false
        await this.compile(mesh).catch(error=>console.warn('fair material',error))
        mesh.visible=false
        this.group.add(mesh)
        return mesh
      })
      made.catch(()=>this.things.delete(what))
      this.things.set(what,made)
    }
    return made
  }
  private take(ware:Ware){
    this.coming=true
    void this.thing(ware.what).then(thing=>{thing.scale.setScalar(1);this.held={ware,thing,left:ware.bites};this.chewing=0},
      ()=>this.ui.toast(tr('Не вдалося завантажити. Спробуйте ще раз.'))).finally(()=>{this.coming=false})
  }
  private drop(){
    if(this.held)this.held.thing.visible=false
    this.held=undefined
  }
  private bite(){
    const h=this.held
    if(!h||this.chewing>0)return
    this.chewing=1
    this.sound.crunch(this.ui.audio)
  }
  private takeBalloon(){
    this.coming=true
    void this.thing('string').then(thing=>{
      const group=new T.Group(),colour=colours[Math.floor(this.r()*colours.length)]
      const shape=new T.SphereGeometry(.15,28,20),p=shape.getAttribute('position')
      // A real one narrows to its knot.
      for(let i=0;i<p.count;i++){const y=p.getY(i),k=y<0?1-.34*(y/.15)**2:1;p.setXYZ(i,p.getX(i)*k,y*(y<0?1.32:1.08),p.getZ(i)*k)}
      shape.computeVertexNormals()
      const ball=new T.Mesh(shape,new T.MeshPhysicalMaterial({color:colour,roughness:.16,clearcoat:.6,clearcoatRoughness:.1,transparent:true,opacity:.93}))
      const string=new T.Mesh(new T.CylinderGeometry(.0016,.0016,1,4),thing instanceof T.Mesh?thing.material as T.Material:undefined)
      ball.castShadow=true
      group.add(ball,string)
      ball.position.copy(this.ui.player).y+=2.2
      this.group.add(group)
      this.held={thing,left:0,balloon:{group,ball,string,v:new T.Vector3()}}
    }).finally(()=>{this.coming=false})
  }
  private release(){
    const b=this.held?.balloon
    if(!b)return
    b.free=0;this.flying.push(b)
    this.drop()
    this.ui.toast(tr('Полетіла над Дніпром…'),2600)
  }
  private fromCastle({x,y,z}:{x:number;y:number;z:number}){
    const {yaw}=this.castle,c=Math.cos(yaw),s=Math.sin(yaw)
    return {x:this.castle.x+c*x+s*z,y,z:this.castle.z-s*x+c*z}
  }
  private slide(p:Player){
    let t=0
    const ground=p.world.ground(this.castle.x,this.castle.z),start={x:p.x,z:p.z},{yaw}=this.castle
    const down=Math.atan2(Math.sin(yaw),-Math.cos(yaw)),up=down+Math.PI
    const end=()=>{p.ride=undefined;p.speed=p.side=p.vertical=0}
    p.ride={end,step:dt=>{
      t+=dt
      const at=slideAt(t),to=this.fromCastle(at),k=Math.min(1,t/.45),floor=p.world.ground(to.x,to.z)
      p.x=start.x+(to.x-start.x)*k;p.z=start.z+(to.z-start.z)*k
      p.y=Math.max(floor,ground+at.y)
      const aim=at.stage==='up'?up:at.stage==='top'?up+Math.PI/2*(t>3.9?2:1):down
      p.yaw+=Math.atan2(Math.sin(aim-p.yaw),Math.cos(aim-p.yaw))*(1-Math.exp(-dt*6))
      p.pitch+=((at.stage==='down'?-.22:at.stage==='up'?.1:-.1)-p.pitch)*(1-Math.exp(-dt*5))
      if(t<slideTime)return
      end()
      p.y=p.world.ground(p.x,p.z)
      this.ui.toast(tr('Юху! Ще раз?'),1800)
    }}
  }
  private readonly hand=new T.Vector3()
  private readonly line=new T.Vector3()
  private tie(b:Balloon,from:T.Vector3){
    const {line}=this,knot=b.ball.position
    line.set(knot.x-from.x,knot.y-.2-from.y,knot.z-from.z)
    const l=line.length()
    b.string.position.copy(from).addScaledVector(line,.5);b.string.scale.y=l
    b.string.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,line.divideScalar(l||1))
  }
  /** After the arm has been posed. */
  frame(dt:number,now:number){
    const {held}=this,{player:p,audio}=this.ui
    this.sound.frame(audio,Math.hypot(this.stage.at.x-p.x,this.stage.at.z-p.z),Math.min(...this.places.map(o=>Math.hypot(o.x-p.x,o.z-p.z))),this.ui.paused)
    if(held&&(p.drive||p.trip||p.swim)){if(held.balloon)this.release();else this.drop()}
    if(held&&this.chewing>0){
      const before=this.chewing
      this.chewing=Math.max(0,this.chewing-dt*1.35)
      held.thing.userData.raise=Math.sin(Math.PI*this.chewing)
      if(before>.5&&this.chewing<=.5){
        held.left--
        const k=.5+.5*held.left/held.ware!.bites
        if(held.ware!.what==='skewer')held.thing.scale.set(1,.55+.45*held.left/held.ware!.bites,1)
        else if(held.ware!.what!=='honey')held.thing.scale.setScalar(k)
      }
      if(!this.chewing){
        held.thing.userData.raise=0
        if(!held.left){const {done}=held.ware!;this.drop();this.ui.toast(done,3200)}
      }
    }
    if(held?.balloon){
      const b=held.balloon,{ball,v}=b,sway=now*.001
      this.hand.copy(held.thing.visible?held.thing.position:this.line.set(p.x+.3*Math.cos(p.yaw),p.y+1.1,p.z+.3*Math.sin(p.yaw)))
      const x=this.hand.x+.1*Math.sin(sway*1.1)+wind[0]*.14+Math.cos(p.yaw)*.18,y=this.hand.y+.68,z=this.hand.z+.1*Math.cos(sway*.9)+wind[1]*.14+Math.sin(p.yaw)*.18
      v.x+=((x-ball.position.x)*16-v.x*4)*dt;v.y+=((y-ball.position.y)*22-v.y*5)*dt;v.z+=((z-ball.position.z)*16-v.z*4)*dt
      ball.position.addScaledVector(v,dt)
      if(ball.position.distanceTo(this.hand)>3)ball.position.set(x,y,z)
      this.tie(b,this.hand)
    }
    for(let i=this.flying.length;i--;){
      const b=this.flying[i],{ball,v}=b
      b.free=b.free!+dt
      const k=1-Math.exp(-dt*1.2)
      v.x+=(wind[0]*1.3+.3*Math.sin(b.free*1.7)-v.x)*k;v.y+=(1.9-v.y)*k;v.z+=(wind[1]*1.3+.3*Math.cos(b.free*1.3)-v.z)*k
      ball.position.addScaledVector(v,dt)
      this.hand.copy(ball.position).y-=.7
      this.hand.x-=v.x*.12;this.hand.z-=v.z*.12
      this.tie(b,this.hand)
      if(b.free>45){
        b.group.removeFromParent();ball.geometry.dispose();(ball.material as T.Material).dispose();b.string.geometry.dispose()
        this.flying.splice(i,1)
      }
    }
  }
}

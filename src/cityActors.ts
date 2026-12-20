import {cushion} from './cafeTable.ts'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import type {Pose} from './cityWire.ts'
import {predict,track,type Motion} from './sampleMotion.ts'
import {blendGait,gaitFor,gaitSpeed} from './gaitBlend.ts'
import {seatPose} from './seated.ts'
import {cafeDrink} from './cafeDrink.ts'
import type {CafeSeat} from './cafeSeats.ts'

function guest(body:T.Object3D,clips:T.AnimationClip[]){
  const mesh=clone(body)
  const mixer=new T.AnimationMixer(mesh)
  const actions=(['Idle','Walk','Run'] as const).map(name=>({name,
    action:mixer.clipAction(T.AnimationClip.findByName(clips,name)!).setEffectiveWeight(Number(name==='Idle')).play()}))
  const chair=seatPose(mesh)
  return {mesh,chair,update(dt:number,speed:number){
    chair.restore()
    blendGait(actions,gaitFor(speed),dt,name=>Math.min(speed/gaitSpeed[name],1.55))
    mixer.update(dt)
  }}
}
type Person=ReturnType<typeof guest>
type Actor={
  pose:Pose,position:T.Vector3,yaw:number,person?:Person,car?:T.Object3D,
  motion:Motion
  // A remote player's glass at a terrace table and the counts replayed.
  drink?:ReturnType<typeof cafeDrink>,sip?:number,cheer?:number
}
export function cityActors(scene:T.Scene,cam:T.PerspectiveCamera,cars:T.Object3D[],source:T.Object3D,clips:T.AnimationClip[],
  blocked:(x:number,z:number,r:number)=>boolean){
  const actors=new Map<string,Actor>(),labels=new Map<string,HTMLElement>()
  let seats:readonly CafeSeat[]=[]
  const group=new T.Group()
  scene.add(group)
  function removeLabel(name:string){
    labels.get(name)?.remove()
    labels.delete(name)
  }
  function leave(name:string){
    removeLabel(name)
    const actor=actors.get(name)
    if(actor){
      // Clones own their skeleton textures. Materials and geometry belong to the garage.
      actor.drink?.dispose()
      for(const obj of [actor.person?.mesh,actor.car]){
        obj?.removeFromParent()
        obj?.traverse(child=>{if(child instanceof T.SkinnedMesh)child.skeleton.dispose()})
      }
      actors.delete(name)
    }
  }
  function receive(name:string,p:Pose){
    let actor=actors.get(name)
    if(actor&&p.seq<=actor.pose.seq)return
    const target=new T.Vector3(p.x,p.y,p.z)
    if(actor&&(actor.pose.model!==p.model||p.jump||target.distanceTo(actor.position)>24)){
      leave(name)
      actor=undefined
    }
    const now=performance.now()
    if(actor){
      track(actor.motion,actor.pose,p,now)
      actor.pose=p
    }else actors.set(name,{pose:p,position:target,yaw:p.yaw,motion:{at:now,gap:0,vx:0,vy:0,vz:0,spin:0}})
  }
  const point=new T.Vector3()
  function label(name:string,pos:T.Vector3,model:number,line?:string){
    let tag=labels.get(name)
    if(!tag){
      tag=document.createElement('div')
      tag.className='cityTag'
      const bubble=document.createElement('span')
      bubble.dir='auto'
      tag.append(bubble,document.createTextNode(name))
      document.getElementById('ui')!.append(tag)
      labels.set(name,tag)
    }
    const bubble=tag.firstElementChild as HTMLElement
    if(bubble.textContent!==(line??''))bubble.textContent=line??''
    point.copy(pos)
    point.y+=model===-1?1.99:1.78
    const distance=cam.position.distanceTo(point)
    if(distance>35)return
    point.project(cam)
    if(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))>1)return
    // Sample the same loaded blockers used by traffic, excluding moving cars and people.
    for(let step=.4;step<distance-.35;step+=.45){
      const t=step/distance
      if(blocked(T.MathUtils.lerp(cam.position.x,pos.x,t),T.MathUtils.lerp(cam.position.z,pos.z,t),.08))return
    }
    tag.hidden=false
    tag.style.left=(1+point.x)*50+'%'
    tag.style.top=(1-point.y)*50+'%'
  }
  function frame(dt:number,lines:Map<string,string>,self:string,body?:{x:number,y:number,z:number,model:number}){
    cam.updateMatrixWorld()
    for(const tag of labels.values())tag.hidden=true
    if(self&&body&&lines.has(self))label(self,new T.Vector3(body.x,body.y,body.z),body.model,lines.get(self))
    else if(self)removeLabel(self)
    const now=performance.now()
    for(const [name,a] of actors){
      const p=a.pose,blend=1-Math.exp(-dt*16),ahead=predict(a.motion,p,now)
      const distance=Math.hypot(ahead.x-a.position.x,ahead.z-a.position.z)*blend
      a.position.lerp(point.set(ahead.x,ahead.y,ahead.z),blend)
      a.yaw+=Math.atan2(Math.sin(ahead.yaw-a.yaw),Math.cos(ahead.yaw-a.yaw))*blend
      if(cam.position.distanceToSquared(a.position)>160*160){
        if(a.car)a.car.visible=false
        if(a.person)a.person.mesh.visible=false
        if(a.drink)a.drink.group.visible=false
        continue
      }
      let model:T.Object3D
      const seat=p.model<0&&p.seat!==undefined?seats[p.seat]:undefined
      if(p.model<0){
        a.person??=guest(source,clips)
        model=a.person.mesh
        const speed=seat?0:distance/Math.max(dt,.001)
        a.person.update(dt,speed)
      }else model=a.car??=clone(cars[p.model])
      if(!model.parent)group.add(model)
      model.visible=true
      model.position.copy(a.position)
      model.rotation.set(0,(p.model<0?Math.PI:0)-a.yaw,0)
      if(seat&&a.person){
        // Seated at a terrace table: the same pose and glass as the
        // local player, replaying each new sip and toast once.
        if(!a.drink){a.drink=cafeDrink();group.add(a.drink.group)}
        if(a.drink.seat!==seat){a.drink.sit(seat);a.sip=p.sip;a.cheer=p.cheer}
        if(p.sip!==a.sip){a.sip=p.sip;a.drink.sip()}
        if(p.cheer!==a.cheer){a.cheer=p.cheer;a.drink.cheer()}
        a.drink.group.visible=true
        a.drink.frame(dt,seat.yaw,0)
        model.position.set(seat.x,seat.y-cushion,seat.z)
        model.rotation.set(0,Math.PI-seat.yaw,0)
        a.person.chair.apply(dt,a.drink)
      }else{
        if(a.drink?.seat)a.drink.stand()
        if(p.model<0)a.person?.chair.apply(dt)
      }
      label(name,a.position,p.model,lines.get(name))
    }
  }
  return {group,receive,frame,leave,seating(list:readonly CafeSeat[]){seats=list},clear(){
    for(const key of actors.keys())leave(key)
    for(const tag of labels.values())tag.remove()
    labels.clear()
  }}
}

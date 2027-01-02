import type {Score} from './playerScore.ts'
import {releasePlates} from './plateMaterial.ts'
import type {Role} from './roleBadge.ts'
import {markRole} from './cityHud.ts'
import {staleCar} from './driveGhost.ts'
import {hexOf,paintCar} from './carPaint.ts'
import {stockRims} from './carWheels.ts'
import {festSeat} from './newYear/gifts.ts'
import {readGesture} from './gesture.ts'
import {gesturePose} from './gesturePose.ts'
import {sparkler,festiveHat} from './newYear/sparkler.ts'
import {cushion} from './cafeTable.ts'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {aboard,code,type Rider} from './sharedRide.ts'
import type {PeerCraft} from './craft.ts'
import {scanSample,seedOf,undress,wearScan} from './playerScan.ts'
import {fillSeats} from './driverSeat.ts'
import type {Surface} from './vehiclePose.ts'
import {peerContact,peerLamps,peerWheels} from './peerCars.ts'
import {catchUp,coast,comeRange,heir,heldUntil,partTime,returnRange} from './heldPeers.ts'
import {carBlend,predict,sideCorrection,track,type Motion} from './sampleMotion.ts'
import {peerDrive} from './peerDrive.ts'
import {isBus,peerBus} from './streetRide.ts'
import {closest,enamelOf,fullPeers,guestWalker,poseCar,standInCar,standIns,walkGuest,type StandInCar} from './peerCrowd.ts'
import type {peerWarmup} from './peerWarmup.ts'
import type {tyreTracks} from './tyreTracks.ts'
import {playerFleet,tracks} from './vehiclePose.ts'
import {enamels as factoryEnamels} from './trafficGlass.ts'
import {blendGait,gaitFor,gaitSpeed} from './gaitBlend.ts'
import {seatPose} from './seated.ts'
import {cafeDrink} from './cafeDrink.ts'
import {swimPose} from './swimPose.ts'
import {Stroke} from './swimming.ts'
import type {Swimming} from './swimScene.ts'
import {seatAtPose,type CafeSeat} from './cafeSeats.ts'

function guest(body:T.Object3D,clips:T.AnimationClip[]){
  const mesh=clone(body)
  undress(mesh)
  const mixer=new T.AnimationMixer(mesh)
  const actions=(['Idle','Walk','Run'] as const).map(name=>({name,
    action:mixer.clipAction(T.AnimationClip.findByName(clips,name)!).setEffectiveWeight(Number(name==='Idle')).play()}))
  const chair=seatPose(mesh),water=swimPose(mesh),gesture=gesturePose(mesh)
  return {mesh,chair,water,gesture,stroke:new Stroke(),scan:undefined as ReturnType<typeof wearScan>,update(dt:number,speed:number){
    gesture.restore()
    water.restore()
    chair.restore()
    blendGait(actions,gaitFor(speed),dt,name=>Math.min(speed/gaitSpeed[name],1.55))
    mixer.update(dt)
  }}
}
// Other players past 160 m are not drawn.
const sight=160*160
// A correction this long is visible as a leap or a dash, m.
const noticed=5
// A standing car reports every five seconds.
const stillLong=12000
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
type Person=ReturnType<typeof guest>
// SkeletonUtils shares the garage materials. Only a ghost owns its faded copies.
function fadeCar(car:T.Object3D){
  const copies=new Map<T.Material,T.Material>(),restore:(()=>void)[]=[]
  function fade(source:T.Material){
    let copy=copies.get(source)
    if(!copy){
      copy=source.clone()
      copy.transparent=true
      copy.opacity*=.5
      copy.depthWrite=false
      copies.set(source,copy)
    }
    return copy
  }
  car.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh))return
    const original=mesh.material
    mesh.material=Array.isArray(original)?original.map(fade):fade(original)
    restore.push(()=>{mesh.material=original})
  })
  return ()=>{
    for(const reset of restore)reset()
    for(const copy of copies.values())copy.dispose()
  }
}
type Actor={
  wheels?:ReturnType<typeof peerWheels>,brakeUntil?:number
  unfade?:()=>void
  spark?:ReturnType<typeof sparkler>;hat?:T.Mesh
  pose:Rider,position:T.Vector3,yaw:number,person?:Person,car?:T.Object3D,
  // Outside the full set: where the body would be, and what is drawn there.
  spot?:T.Object3D,standIn?:StandInCar,walker?:ReturnType<typeof guestWalker>
  // Present while the driver's client reports its own velocity.
  drive?:ReturnType<typeof peerDrive>
  bus?:ReturnType<typeof peerBus>
  // The colour of a stand-in whose driver chose one.
  own?:T.Color
  motion:Motion,pitch:number,roll:number,power:number,near?:boolean
  // A remote player's glass at a terrace table and the counts replayed.
  drink?:ReturnType<typeof cafeDrink>,sip?:number,cheer?:number
  // The connection is gone: a picture easing to a stop, under a key of its own.
  held?:{name:string;text:string;role?:Role;old:boolean;until:number;brief:boolean;since:number;speed:number
    at:ReturnType<typeof coast>;dive:number;lean:number}
  // Still some way from where the last report or the held picture says.
  catching?:boolean
}
export function cityActors(scene:T.Scene,cam:T.PerspectiveCamera,cars:T.Object3D[],source:T.Object3D,clips:T.AnimationClip[],
  blocked:(x:number,z:number,r:number)=>boolean,
  // Surface of the water around a point below it.
  surface?:(x:number,y:number,z:number)=>number|undefined,
  trace?:ReturnType<typeof tyreTracks>['trace'],
  // Builds a new body's shaders ahead, one at a time.
  warmup?:ReturnType<typeof peerWarmup>,limit=fullPeers){
  const actors=new Map<string,Actor>(),labels=new Map<string,HTMLElement>()
  let seats:readonly CafeSeat[]=[]
  const swimmers:Swimming[]=[]
  const group=new T.Group()
  group.name='Other players'
  let road:Surface=(_x,_z,y)=>y,contact:ReturnType<typeof peerContact>|undefined
  let lights:ReturnType<typeof peerLamps>|undefined
  scene.add(group)
  function removeLabel(name:string){
    labels.get(name)?.remove()
    labels.delete(name)
  }
  // Clones own their skeleton textures. Materials and geometry belong to the garage.
  function release(actor:Actor){
    actor.person?.scan?.remove()
    actor.unfade?.()
    if(actor.car)releasePlates(actor.car)
    actor.spark?.wand.removeFromParent()
    actor.spark?.dispose()
    actor.hat?.removeFromParent()
    actor.drink?.dispose()
    for(const obj of [actor.person?.mesh,actor.car]){
      obj?.removeFromParent()
      obj?.traverse(child=>{if(child instanceof T.SkinnedMesh)child.skeleton.dispose()})
    }
    actor.unfade=actor.spark=actor.hat=actor.drink=actor.person=actor.car=actor.wheels=undefined
  }
  // Faded copies lose the shader names of their paint, so the first ghost of a
  // model links a set of its own. On a phone it stays solid until they are ready.
  const faded=new Map<number,T.Object3D>()
  function fadeReady(model:number){
    if(!warmup)return true
    let body=faded.get(model)
    if(!body){
      faded.set(model,body=clone(cars[model]))
      fadeCar(body)
    }
    return warmup.ready(body)
  }
  function leave(name:string){
    removeLabel(name)
    const actor=actors.get(name)
    if(actor){
      release(actor)
      actors.delete(name)
    }
  }
  const nearest=closest<Actor>(limit),enamels=new Map<number,T.Color>()
  // Fully drawn players of the last frame.
  let full=0
  // Players who have come within sight so far, for the report of a lost picture.
  let arrived=0
  // Players outside the full set are still placed, labelled, lit and counted.
  // Only their body comes from the batches of the street, which have no café glass,
  // sparkler, festive hat or fade of a stale car.
  function standFor(name:string,a:Actor,dt:number,dx:number,dz:number,seat?:{x:number;y:number;z:number;yaw:number}){
    const p=a.pose,spot=a.spot!
    if(isBus(p.model)){
      const bus=a.bus??=peerBus(p.model,seedOf(a.held?.name??name)),{x,y,z}=spot.position,run=dx*Math.sin(a.yaw)-dz*Math.cos(a.yaw)
      // Drawn a frame later, so one step ahead, as in poseCar.
      bus.x=x+dx;bus.y=y;bus.z=z+dz;bus.u=Math.sin(a.yaw);bus.v=-Math.cos(a.yaw)
      bus.metres+=run;bus.speed=Math.abs(run)/Math.max(dt,.001);bus.braking=p.braking??performance.now()<(a.brakeUntil??0)
      standIns.buses.push(bus)
      return
    }
    if(p.model<0){
      if(seat){spot.position.set(seat.x,seat.y-cushion,seat.z);spot.rotation.y=Math.PI-seat.yaw}
      a.walker??=guestWalker(seedOf(a.held?.name??name))
      a.walker.chosen=p.look
      walkGuest(a.walker,spot,dt,seat?0:dx,seat?0:dz,!!seat)
      standIns.walkers.push(a.walker)
      return
    }
    let color=enamels.get(p.model)
    if(!color)enamels.set(p.model,color=cars[p.model]?enamelOf(cars[p.model]):factoryEnamels[p.model])
    a.standIn??=standInCar(p.model,color)
    const hex=hexOf(p.coat??0)
    a.standIn.color=hex===undefined?color:(a.own??=new T.Color()).setHex(hex)
    a.standIn.metres+=dx*Math.sin(a.yaw)-dz*Math.cos(a.yaw)
    poseCar(a.standIn,spot,dx,dz)
    standIns.cars.push(a.standIn)
  }
  // Half of this player's round trip, ms. Set each frame, used on arrival.
  let lag=0
  const wall=(x:number,z:number)=>blocked(x,z,.4)
  // Players shown when the connection closed, and the code their passengers use for this one.
  let most=0,serial=0,mine=NaN
  function rekey(key:string,name:string,a:Actor){
    actors.delete(key)
    actors.set(name,a)
    const tag=labels.get(key)
    if(tag){labels.delete(key);labels.set(name,tag)}
  }
  // Guest names may pass to other people while nobody listens, so held players
  // leave the names free. They stay until `welcome` or `clear`.
  function hold(self:string,now:number){
    removeLabel(self)
    mine=code(self)
    for(const [name,a] of [...actors])if(!a.held)freeze(name,a,now,Infinity)
    for(const name of [...labels.keys()])if(!actors.has(name))removeLabel(name)
    most=actors.size
  }
  function freeze(name:string,a:Actor,now:number,until:number){
    const {x,y,z}=a.position,m=a.motion
    a.held={name,text:display(name),role:badges.get(name),old:false,until,brief:until!==Infinity,since:now,speed:Math.hypot(m.vx,m.vz),
      at:coast({x,y,z,yaw:a.yaw},m,now,a.pose.hull?undefined:wall),dive:a.drive?.dive??0,lean:a.drive?.lean??0}
    a.drive=a.catching=undefined
    a.motion={at:now,gap:0,vx:0,vy:0,vz:0,spin:0}
    rekey(name,'~'+ ++serial,a)
  }
  // Somebody's connection ended while this one goes on. They are mostly back in
  // a moment, and the next pose under that name takes the picture over.
  function part(name:string){
    const a=actors.get(name)
    // A boat or a helicopter stays moored as an object of its own.
    if(!a?.near||a.pose.ride||a.pose.hull)return leave(name)
    const now=performance.now()
    freeze(name,a,now,now+partTime)
  }
  // This page is back. `same` room: names still mean the same people. `stay`:
  // so does this player's, and a shared ride goes on.
  function welcome(now:number,same:boolean,stay:boolean,driver?:string){
    const waiting=[...actors].filter(([,a])=>a.held)
      .sort(([,a],[,b])=>cam.position.distanceToSquared(b.position)-cam.position.distanceToSquared(a.position))
    for(const [i,[key,a]] of waiting.entries()){
      const h=a.held!
      // Their vehicle, or their seat, is this player's own from now on.
      if(!stay&&!h.old&&(h.name===driver||a.pose.ride?.code===mine)){leave(key);continue}
      if(!same)h.old=true
      if(h.until===Infinity)h.until=heldUntil(h.since,now,i/waiting.length)
    }
  }
  function drop(name?:string){
    for(const [key,a] of actors)if(a.held&&(name===undefined||!a.held.old&&a.held.name===name))leave(key)
  }
  function* waiting(){
    for(const [key,{held:h,pose,position:{x,z}}] of actors)
      if(h)yield [key,{name:h.name,pose,x,z,speed:h.speed,since:h.since,old:h.old}] as const
  }
  // The held picture of a player who has just reported, now theirs again.
  function returned(name:string,p:Rider,now:number){
    const key=heir(waiting(),name,p,now),a=key===undefined?undefined:actors.get(key)
    if(!a){
      // Never keep more bodies than the crowd had before the outage.
      if(actors.size<most)return
      let last:string|undefined,range=-1
      for(const [key,a] of actors)if(a.held&&!a.held.brief){
        const d=cam.position.distanceToSquared(a.position)
        if(d>range){range=d;last=key}
      }
      if(last!==undefined)leave(last)
      return
    }
    if(a.pose.model!==p.model||a.pose.hull?.kind!==p.hull?.kind){leave(key!);return}
    rekey(key!,name,a)
    a.held=a.brakeUntil=undefined
    a.pose=p
    a.motion={at:now,gap:0,vx:0,vy:0,vz:0,spin:0}
    // Counters went on meanwhile. Do not replay a toast from the gap.
    a.sip=p.sip;a.cheer=p.cheer
    point.set(p.x,p.y,p.z)
    a.catching=point.distanceTo(a.position)<=(p.hull?400:returnRange)
    if(!a.catching){a.position.copy(point);a.yaw=p.yaw}
    return a
  }
  // Tells that a player nearby turned out far from where they were shown:
  // `placed` there at once, or on the way there in view.
  let leapt:((placed:boolean)=>void)|undefined
  function receive(name:string,p:Rider){
    const back=actors.has(name)?undefined:returned(name,p,performance.now())
    let actor=back??actors.get(name)
    if(!back&&actor&&p.seq<=actor.pose.seq)return
    const target=new T.Vector3(p.x,p.y,p.z)
    const now=performance.now()
    if(!back&&actor){
      const {pose,motion,near,catching}=actor,away=target.distanceTo(actor.position)
      // The sender may have been silent, or their poses stuck on the way here.
      const silence=Math.max(now-motion.at,pose.sent!==undefined&&p.sent!==undefined?p.sent-pose.sent:0)/1000
      const limit=p.hull?400:catching?returnRange:comeRange(silence,p.model>=0)
      const other=pose.model!==p.model||pose.hull?.kind!==p.hull?.kind
      if(near&&!other&&!p.jump&&away>noticed&&!catching)leapt?.(away>limit)
      if(other||p.jump||away>limit){
        leave(name)
        actor=undefined
      }else if(away>3&&!p.hull)actor.catching=true
    }
    // Whoever is back is already placed.
    if(actor&&!back){
      // The relay repeats far players only every two seconds, and aircraft are seen from there.
      const speed=Math.hypot(actor.motion.vx,actor.motion.vz)
      track(actor.motion,actor.pose,p,now,p.hull?3.5:1.5)
      // Older relays strip pedal state. Keep short decelerations visible between samples.
      const m=actor.motion
      if(p.model>=0&&p.braking===undefined&&m.gap>0&&m.gap<=.2&&speed-Math.hypot(m.vx,m.vz)>2.5*m.gap)
        actor.brakeUntil=now+180
      actor.pose=p
    }else if(!actor)actors.set(name,actor={pose:p,position:target,yaw:p.yaw,motion:{at:now,gap:0,vx:0,vy:0,vz:0,spin:0},
      pitch:p.hull?.pitch??0,roll:p.hull?.roll??0,power:p.hull?.power??0})
    if(p.model>=0&&p.go){
      const {x,y,z}=actor.position
      ;(actor.drive??=peerDrive(wall)).receive(p,actor.motion,now,lag,{x,y,z,yaw:actor.yaw})
    }else actor.drive=undefined
  }
  let display=(name:string)=>name,badges:ReadonlyMap<string,Role>=new Map()
  const point=new T.Vector3()
  // Names of passengers stack in rows above the driver's.
  function label(name:string,pos:T.Vector3,height:number,line?:string,row=0,reach=35){
    let tag=labels.get(name)
    if(!tag){
      tag=document.createElement('div')
      tag.className='cityTag'
      const bubble=document.createElement('span')
      bubble.dir='auto'
      tag.append(bubble,document.createTextNode(''))
      document.getElementById('ui')!.append(tag)
      labels.set(name,tag)
    }
    const held=actors.get(name)?.held,text=held?held.text:display(name)
    if(tag.lastChild!.textContent!==text)tag.lastChild!.textContent=text
    markRole(tag,held?held.role:badges.get(name))
    const bubble=tag.firstElementChild as HTMLElement
    if(bubble.textContent!==(line??''))bubble.textContent=line??''
    point.copy(pos)
    point.y+=height
    const distance=cam.position.distanceTo(point)
    if(distance>reach)return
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
    tag.style.marginTop=row?-row*18+'px':''
  }
  // The rear tyres leave the rubber, as on the driver's own screen. `trace`
  // takes a slide of the whole car, so split it to hold the front axle still.
  function skidMark(a:Actor,model:number,skid:number){
    const fleet=playerFleet[model],[front,rear]=tracks[fleet],slip=Math.max(0,skid*1.2-.18)/.15
    trace!(a,a.position.x,a.position.y,a.position.z,Math.sin(a.yaw),-Math.cos(a.yaw),fleet,
      slip*front/(front+rear),-slip/(front+rear),0)
  }
  const tall=(p:Rider|{model:number;hull?:undefined})=>p.hull?p.hull.kind==='heli'?3.95:p.hull.kind==='stork'?1.45:1.7:p.model===-1?1.99:1.78
  // A name in the sky is read from farther away than one in the street.
  const reach=(p:Rider)=>p.hull?.kind==='heli'?400:p.hull?.kind==='stork'?200:35
  // Boats, helicopters and storks of other players, drawn by craft.ts.
  const vessels:PeerCraft[]=[],empty:readonly number[]=[]
  // `me` is the local player and `driver` the one whose vehicle they ride in.
  // That vehicle is drawn as the local one, so it is left out here.
  // Returns how many other players are drawn within sight.
  function frame(dt:number,frameAt:number,ownLag:number,lines:Map<string,string>,self:string,bodies:ReadonlyMap<string,Rider>,me:T.Vector3,height:number,shown:boolean,driver?:string,showName?:(name:string)=>string,roles?:ReadonlyMap<string,Role>,scores?:ReadonlyMap<string,Score>){
    if(showName)display=showName
    if(roles)badges=roles
    cam.updateMatrixWorld()
    for(const tag of labels.values())tag.hidden=true
    if(self&&shown&&lines.has(self))label(self,me,height,lines.get(self))
    else if(self)removeLabel(self)
    lag=ownLag
    const now=performance.now()
    let riding=false,near=0
    for(const [key,a] of actors)if(a.held&&now>=a.held.until)leave(key)
    const isDriver=(name:string,{held:h}:Actor)=>driver!==undefined&&(h?!h.old&&h.name===driver:name===driver)
    const said=(name:string,{held:h}:Actor)=>h?self?undefined:lines.get(h.name):lines.get(name)
    // Held passengers sit with held drivers of the same room, live ones with live.
    const together=(a:Actor,b:Actor)=>a.held?.old===b.held?.old
    function seated(name:string,a:Actor){
      if(!a.held)return aboard(bodies,name).map(o=>o.place)
      const wanted=code(a.held.name),list:number[]=[]
      for(const b of actors.values())if(b.pose.ride?.code===wanted&&together(a,b))list.push(b.pose.ride.place)
      return list
    }
    full=0
    standIns.reset()
    nearest.reset()
    for(const [name,a] of actors){
      riding||=!!a.pose.ride
      if(a.pose.ride||a.pose.hull||isDriver(name,a))continue
      const range=cam.position.distanceToSquared(a.position)
      if(range<=sight)nearest.offer(a,range)
    }
    nearest.settle()
    vessels.length=0
    swimmers.length=0
    lights?.reset()
    contact?.reset()
    for(const [name,a] of actors){
      if(a.spark){a.spark.restore();a.spark.wand.visible=false}
      if(a.hat)a.hat.visible=false
      if(a.pose.ride){
        if(a.person)a.person.mesh.visible=false
        a.drink?.stand()
        continue
      }
      const p=a.pose,h=a.held,ahead=h?.at(now)??a.drive?.frame(dt,frameAt)??predict(a.motion,p,p.model>=0?frameAt:now,p.model>=0,p.hull?.1:.25)
      const gap=Math.hypot(ahead.x-a.position.x,ahead.z-a.position.z)
      let blend=h||a.drive?1:p.model>=0?carBlend(a.motion,dt,gap):1-Math.exp(-dt*(p.hull&&a.motion.gap>1?2:16))
      if(a.catching){
        // Exact motion pays the distance back by itself, so `gap` says nothing there.
        if(a.drive?Math.hypot(p.x-a.position.x,p.z-a.position.z)<20:gap<1)a.catching=false
        else if(!a.drive)blend=catchUp(blend,gap,Math.hypot(a.motion.vx,a.motion.vz),dt)
      }
      if(h){h.dive*=Math.exp(-dt*4);h.lean*=Math.exp(-dt*4)}
      const distance=gap*blend
      const oldX=a.position.x,oldZ=a.position.z
      a.position.lerp(point.set(ahead.x,ahead.y,ahead.z),blend)
      const turn=Math.atan2(Math.sin(ahead.yaw-a.yaw),Math.cos(ahead.yaw-a.yaw))*blend
      if(p.model>=0&&!a.drive&&!h){
        const heading=a.yaw+turn*.5
        const side=sideCorrection(a.motion,p.yaw,heading,a.position.x-oldX,a.position.z-oldZ,dt,frameAt)
        a.position.x+=side*Math.cos(heading)
        a.position.z+=side*Math.sin(heading)
      }
      a.yaw+=turn
      const close=cam.position.distanceToSquared(a.position)<=sight
      if(close&&!a.near&&!h)arrived++
      a.near=close
      if(isDriver(name,a)){
        if(a.car)a.car.visible=false
        label(name,me,height,said(name,a))
        continue
      }
      const inside=riding&&(p.hull||p.model>=0)?seated(name,a):empty
      if(p.hull){
        const {kind,index,landed,pitch,roll,power}=p.hull,{motion:m}=a,sin=Math.sin(a.yaw),cos=Math.cos(a.yaw)
        if(a.person)a.person.mesh.visible=false
        if(close&&!h)near++
        vessels.push({kind,index,landed,pitch:a.pitch=mix(a.pitch,pitch,blend),roll:a.roll=mix(a.roll,roll,blend),
          power:a.power=mix(a.power,power,blend*.3),x:a.position.x,y:a.position.y,z:a.position.z,yaw:a.yaw,
          speed:m.vx*sin-m.vz*cos,turn:m.spin,places:inside,vip:badges.has(name),...h&&{held:true}})
        label(name,a.position,tall(p),said(name,a),0,reach(p))
        continue
      }
      if(!close){
        if(a.car)a.car.visible=false
        if(a.person)a.person.mesh.visible=false
        if(a.drink)a.drink.group.visible=false
        continue
      }
      if(!h)near++
      let model:T.Object3D
      const seat=p.model<0?seatAtPose(seats,p):undefined
      // A VIP or a street car has no garage body: the street fleet always draws it.
      const whole=nearest.has(a)&&(p.model<0||!!cars[p.model])&&(warmup?.ready(p.model<0?scanSample(source)??source:cars[p.model])??true)
      if(whole){if(!h)full++;a.spot=undefined}
      // A stand-in shows from the next frame. The body stays for this one, so
      // the player never blinks out between the two.
      else if(a.spot)release(a)
      if(!whole&&!a.person&&!a.car)model=a.spot??=new T.Object3D()
      else if(p.model<0){
        a.person??=guest(source,clips)
        // Scans that arrive later dress whoever is here already.
        // A player may become somebody else in the middle of the street.
        if(a.person.scan&&a.person.scan.code!==(p.look??0)){a.person.scan.remove();a.person.scan=undefined}
        a.person.scan??=wearScan(a.person.mesh,h?.name??name,p.look)
        model=a.person.mesh
        const speed=seat||p.carousel?0:distance/Math.max(dt,.001)
        a.person.update(dt,speed)
      }else{
        if(!a.car){
          a.car=clone(cars[p.model])
          a.wheels=peerWheels(a.car,p.model)
          stockRims(a.car)
          // The original may carry this player's own passengers.
          for(const o of a.car.children.filter(o=>o.name==='Seated passenger'))a.car.remove(o)
        }
        model=a.car
        // A clone starts in this player's own colour and wheels.
        if(!a.unfade&&!h){
          const style=scores?.get(name)?.[4]
          paintCar(model,hexOf(p.coat??0),style?.plate,style?.district,style?.tuning)
        }
        // Silence says nothing about a held driver: leave the car as it was.
        if(h){/* As it was. */}
        else if(p.ghost||staleCar(now,a.motion.at)){if(a.unfade||fadeReady(p.model))a.unfade??=fadeCar(model)}
        else if(a.unfade){a.unfade();a.unfade=undefined}
        const metres=(a.position.x-oldX)*Math.sin(a.yaw)-(a.position.z-oldZ)*Math.cos(a.yaw)
        a.wheels!(metres,dt,p,a.motion,a.drive)
        fillSeats(model,inside)
      }
      if(model!==a.spot&&!model.parent)group.add(model)
      model.visible=true
      model.position.copy(a.position)
      model.rotation.set(0,(p.model<0?Math.PI:0)-a.yaw,0)
      if(p.model>=0&&!isBus(p.model)){
        if(cam.position.distanceToSquared(a.position)<60*60){
          contact??=peerContact(scene)
          contact.add(model,a.position,a.yaw,p.model,road,!!a.unfade)
        }
        const body=h??a.drive
        if(body){
          if(p.model){model.rotation.x+=body.dive;model.rotation.z+=body.lean}
          if(!h&&p.skid&&trace&&!a.unfade&&cam.position.distanceToSquared(a.position)<80*80)skidMark(a,p.model,p.skid)
        }
        lights??=peerLamps(scene)
        lights.add(model,p.model,p.braking??now<(a.brakeUntil??0),a.motion.vx*Math.sin(a.yaw)-a.motion.vz*Math.cos(a.yaw))
      }
      if(!whole){
        const spot=a.spot??=new T.Object3D()
        if(spot!==model){spot.position.copy(model.position);spot.rotation.copy(model.rotation)}
        standFor(name,a,dt,a.position.x-oldX,a.position.z-oldZ,p.carousel??seat)
      }
      if(p.carousel&&a.person){
        const s=p.carousel
        if(a.drink?.seat)a.drink.stand()
        model.position.set(s.x,s.y-cushion,s.z)
        model.rotation.set(0,Math.PI-s.yaw,0)
        a.person.chair.apply(dt,undefined,false,true)
      }else if(seat&&a.person){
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
        if(p.model<0&&a.person){
          a.person.chair.apply(dt)
          // A person standing under the surface is swimming: the pose on the
          // wire carries only the position.
          const {x,y,z}=a.position,top=surface?.(x,y,z),{stroke,water}=a.person
          if(top!==undefined){
            stroke.update(dt,distance/Math.max(dt,.001),top-y)
            water.apply(stroke,x,top,z,y,Math.PI-a.yaw)
            swimmers.push({x,surface:top,z,yaw:a.yaw,stroke})
          }
          const {move}=readGesture(p),{gesture}=a.person
          // Someone who walks off no longer dances, even before the news arrives.
          if(top===undefined&&(move||gesture.active)&&cam.position.distanceToSquared(a.position)<120**2)
            gesture.apply(move==='dance'&&distance/Math.max(dt,.001)>1?undefined:move,dt)
        }
      }
      if(p.seat===festSeat&&a.person&&cam.position.distanceToSquared(a.position)<80**2){
        const {spark}=readGesture(p)
        if(spark){
          if(!a.spark){a.spark=sparkler();group.add(a.spark.wand)}
          a.spark.raise(model)
          a.spark.frame(spark,cam.position)
        }
        if(p.cheer===1){
          if(!a.hat){a.hat=festiveHat();group.add(a.hat)}
          model.getObjectByName('head')!.getWorldPosition(a.hat.position)
          a.hat.rotation.y=model.rotation.y
          a.hat.visible=true
        }
      }
      label(name,a.position,tall(p),said(name,a))
    }
    contact?.flush()
    lights?.flush()
    if(!riding)return near
    // Passengers have no place of their own: their names go with the vehicle.
    const rows=new Map<number,number>()
    for(const [name,a] of actors){
      const ride=a.pose.ride
      if(!ride)continue
      const row=(rows.get(ride.code)??0)+1
      rows.set(ride.code,row)
      const own=(a.held?!a.held.old&&ride.code===mine:ride.code===code(self))||
        !a.held?.old&&driver!==undefined&&ride.code===code(driver)
      if(own){label(name,me,height,said(name,a),row);continue}
      for(const [other,b] of actors)if(!b.pose.ride&&together(a,b)&&code(b.held?.name??other)===ride.code){
        a.position.copy(b.position)
        label(name,b.position,tall(b.pose),said(name,a),row,reach(b.pose))
        break
      }
    }
    return near
  }
  // Speed over the ground from the last two samples, zero once they stop.
  const pace=(name:string)=>{
    const m=actors.get(name)?.motion
    return m&&performance.now()-m.at<1000?Math.hypot(m.vx,m.vz):0
  }
  return {group,onLeap(run:(placed:boolean)=>void){leapt=run},receive,frame,leave,part,hold,welcome,drop,pace,swimmers,
    /** While the player is still choosing, nobody sees the work. */
    warmAhead(open:()=>boolean){
      const scan=scanSample(source)
      return warmup?.ahead([...scan?[scan]:[],...cars.filter(Boolean)],open)
    },
    drawn:()=>full,arrived:()=>arrived,
    // Where a car is drawn now, ahead of its last report.
    place(name:string){
      const a=actors.get(name)
      return a?.drive&&a.position
    },
    // The same car with its velocity, while it is certain enough to be solid. A
    // car making up for a silence is a guess, and nobody may be hit by a guess.
    solid(name:string,now:number){
      const a=actors.get(name),m=a?.motion
      if(!a?.drive||!m||a.catching||now-m.at>(Math.hypot(m.vx,m.vz)>.5?500:stillLong))return
      const {x,y,z}=a.position,{yaw,drive}=a,[ox,oz]=drive.owed
      if(!drive.knocked&&Math.hypot(ox,oz)>2)return
      return {x,y,z,yaw,ox,oz,...drive.velocity(yaw,now),
        bump(vx:number,vz:number,spin:number){drive.bump(vx,vz,spin,yaw)},
        shift(dx:number,dz:number){drive.shift(dx,dz);a.position.x+=dx;a.position.z+=dz}}
    },
    speaking:(name:string,on:boolean)=>labels.get(name)?.classList.toggle('speaking',on),
    setLimit:(n:number)=>nearest.setLimit(n),
    setRoad(surface:Surface){road=surface},
    stale(name:string,now:number){
      const actor=actors.get(name)
      return actor&&staleCar(now,actor.motion.at)
    },
    round(name:string){actors.get(name)?.drink?.round()},
    vessels:vessels as readonly PeerCraft[],seating(list:readonly CafeSeat[]){seats=list},clear(){
    lights?.reset()
    contact?.reset()
    for(const key of actors.keys())leave(key)
    standIns.reset()
    full=0
    vessels.length=0
    for(const tag of labels.values())tag.remove()
    labels.clear()
  }}
}

import {flagCloth} from './flagCloth.ts'
import {recolor,uploadFrom0} from './instanceTint.ts'
import {raining} from './wetness.ts'
import * as T from 'three'
import {boatRoutes,hulls,station,type Craft,type Route} from './boatRoutes.ts'
import {boatShape} from './boatModel.ts'
import {boatWakes} from './boatWake.ts'
import {navLamps} from './craftParts.ts'
import {craftFinish,craftGlass} from './craftFinish.ts'
import {nightPower} from './lampGlow.ts'

import type {Waterway} from './waterway.ts'
import type {Point} from './types.ts'

// Slow heave under a hull. It uses the two wave directions and rates of
// riverWater.ts with the short ripples a hull cannot follow left out, so the
// bobbing and the shading run on the same clock.
export type Swell={y:number;pitch:number;roll:number}
export function swell(x:number,z:number,seconds:number,length:number,chop:number,out:Swell){
  const a=(x*.38+z*1.72)*.09+seconds,b=(x*1.19-z*.64)*.11-.79*seconds
  const k=chop/(1+length*.32)
  out.y=k*(.055*Math.sin(a)+.04*Math.sin(b))
  out.pitch=k*(.024*Math.cos(a+.7)+.012*Math.sin(b))
  out.roll=k*(.034*Math.cos(b)+.02*Math.sin(a*.83))
  return out
}

// Who is out at this hour. River cargo runs around the clock, excursions by
// day, private boats from dawn to dusk and fewer in rain or mist. The game
// is set in the open season, so there is no winter lay-up.
export function onDuty(kind:Craft,n:number,hour:number,weather:string){
  if(kind==='barge')return true
  if(kind==='launch')return hour>=8&&hour<21.5&&weather!=='Mist'
  if(hour<5.5||hour>=22)return false
  const early=hour<8||hour>=20,poor=raining(weather)||weather==='Mist'
  return !(early||poor)||n%2===0
}

export type Afloat={route:Route;n:number;seed:number;x:number;z:number;y:number;yaw:number;speed:number;curve:number;shown:boolean;out:boolean}
// Position and heading as a pure function of time: bow and stern both ride
// the lane, so a hull turns about its middle like the real thing.
const bow:Point=[0,0],stern:Point=[0,0]
export function follow(b:Afloat,seconds:number){
  const {track,kind,speed}=b.route,s=station(b.route,b.n,seconds),half=hulls[kind].length
  b.out=!!b.route.gap&&(s===undefined||s<half||s>track.length-half)
  if(s===undefined){b.out=true;return}
  const loop=!b.route.gap,wrap=(v:number)=>loop?(v+track.length)%track.length:v
  track.at(wrap(s-half),stern);track.at(wrap(s+half),bow)
  b.x=(bow[0]+stern[0])/2;b.z=(bow[1]+stern[1])/2
  b.yaw=Math.atan2(bow[0]-stern[0],stern[1]-bow[1])
  const reach=half+6
  track.at(wrap(s+reach+half),bow);track.at(wrap(s+reach-half),stern)
  const turn=Math.atan2(bow[0]-stern[0],stern[1]-bow[1])-b.yaw
  b.curve=Math.atan2(Math.sin(turn),Math.cos(turn))/reach
  b.speed=speed
}

const paints:Record<Craft,number[]>={
  launch:[0x2a6a90,0x2f7f6d,0x2a6a90,0x7d3530],barge:[0x33424d,0x5a2f2a,0x2f4a3d],
  motorboat:[0xe9ebe6,0x3f7fa8,0xc9d3cf,0xb84a3b,0xe6cf62,0x5d8f6b]
}
const lights:Record<Craft,[number,number,number,number,number,number,number][]>={
  // x, y, z, size, then the colour. Red to port, green to starboard.
  launch:[[4,5.2,-1.75,.7,1,.08,.05],[4,5.2,1.75,.7,.06,1,.22],[3,8,0,.8,1,.96,.86],[-12.9,2.6,0,.6,1,.96,.86]],
  barge:[[-16.4,5.4,-2.3,.8,1,.08,.05],[-16.4,5.4,2.3,.8,.06,1,.22],[-17.2,9.3,0,.9,1,.96,.86],[21.2,4.7,0,.8,1,.96,.86]],
  motorboat:[[1.9,.86,-.26,.3,1,.08,.05],[1.9,.86,.26,.3,.06,1,.22],[-2.3,1.1,0,.34,1,.96,.86]]
}
const nearby=230,horizon=2500
type Weather={hour:number;weather:string}
type BoatPool={paint:T.InstancedMesh;trim:T.InstancedMesh;glass?:T.InstancedMesh;flag?:T.InstancedMesh;colorDirty:boolean}
export type BoatCull={frustum:T.Frustum;flying:boolean}
const cullSphere=new T.Sphere()
const riverHorizon=(kind:Craft,mobile:boolean,flying:boolean)=>
  kind==='motorboat'?(mobile&&!flying?900:1500):(mobile&&!flying?1400:horizon)

export class Boats{
  readonly group=new T.Group()
  readonly boats:Afloat[]
  private water:Waterway
  private mobile:boolean
  private pools=new Map<string,BoatPool>()
  private nearPools={} as Record<Craft,BoatPool>
  private farPools={} as Record<Craft,BoatPool>
  private wakes:ReturnType<typeof boatWakes>
  private lamps:T.InstancedMesh
  private eye={x:NaN,z:NaN}
  private pose=new T.Matrix4()
  private tilt=new T.Euler(0,0,0,'YZX')
  private spot=new T.Matrix4()
  private point=new T.Vector3()
  private sway:Swell={y:0,pitch:0,roll:0}
  // The fine meshes draw on phones only within a shorter radius.
  constructor(water:Waterway,mobile=false){
    this.water=water;this.mobile=mobile
    this.boats=boatRoutes().flatMap((route,i)=>Array.from({length:route.boats},(_,n):Afloat=>
      ({route,n,seed:i*7+n*3,x:0,z:0,y:0,yaw:0,speed:0,curve:0,shown:false,out:false})))
    const finish=craftFinish(),clear=craftGlass()
    const count=(kind:Craft)=>this.boats.filter(b=>b.route.kind===kind).length
    for(const kind of Object.keys(hulls) as Craft[])for(const far of [false,true]){
      const shape=boatShape(kind,far),make=(g:T.BufferGeometry,m=finish)=>{
        const mesh=new T.InstancedMesh(g,m,count(kind))
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.frustumCulled=false;mesh.count=0;mesh.receiveShadow=!far
        mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
        mesh.name='boat-'+kind+(far?'-far':'')
        this.group.add(mesh)
        return mesh
      }
      const paint=make(shape.paint),trim=make(shape.trim),glass=shape.glass&&make(shape.glass,clear)
      const flag=shape.flag&&make(shape.flag,flagCloth)
      if(glass)glass.renderOrder=2
      // Allocate the colours up front: adding them later would recompile.
      const white=new T.Color(1,1,1)
      for(let i=0;i<count(kind);i++){paint.setColorAt(i,white);trim.setColorAt(i,white)}
      paint.instanceColor!.setUsage(T.DynamicDrawUsage)
      const entry:BoatPool={paint,trim,glass,flag,colorDirty:false}
      this.pools.set(kind+far,entry)
      if(far)this.farPools[kind]=entry
      else this.nearPools[kind]=entry
    }
    this.wakes=boatWakes(this.boats.length)
    this.lamps=navLamps(this.boats.length*4)
    this.lamps.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if(this.lamps.instanceColor)this.lamps.instanceColor.setUsage(T.DynamicDrawUsage)
    this.wakes.mesh.matrixAutoUpdate=this.wakes.mesh.matrixWorldAutoUpdate=false
    this.lamps.matrixAutoUpdate=this.lamps.matrixWorldAutoUpdate=false
    this.group.add(this.wakes.mesh,this.lamps)
    this.group.name='river-traffic'
    this.group.matrixAutoUpdate=this.group.matrixWorldAutoUpdate=false
    this.group.updateMatrixWorld=function(force?:boolean){
      if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
    }
  }
  // Boats stay deterministic in position. Only appearing and leaving waits
  // until the viewer is far away, so nothing vanishes in plain sight.
  update(x:number,z:number,seconds:number,{hour,weather}:Weather){
    const cut=!(Math.hypot(x-this.eye.x,z-this.eye.z)<150)
    this.eye.x=x;this.eye.z=z
    for(const b of this.boats){
      follow(b,seconds)
      if(b.out){b.shown=false;continue}
      const duty=onDuty(b.route.kind,b.seed,hour,weather)
      if(duty!==b.shown&&(cut||Math.hypot(b.x-x,b.z-z)>600||b.route.gap>0&&this.edge(b)))b.shown=duty
    }
  }
  private edge(b:Afloat){
    const [l,t,r,h]=this.water.world.city.bounds
    return Math.min(b.x-l,b.z-t,r-b.x,h-b.z)<80
  }
  frame(eye:{x:number;z:number},seconds:number,sky:Weather,cull?:BoatCull){
    this.update(eye.x,eye.z,seconds,sky)
    for(const p of this.pools.values()){
      p.paint.count=p.trim.count=0;p.colorDirty=false
      if(p.glass)p.glass.count=0
      if(p.flag)p.flag.count=0
    }
    this.wakes.begin(seconds);this.lamps.count=0
    const night=nightPower.value>.001,limit=this.mobile?120:nearby
    const frustum=cull?.frustum,flying=cull?.flying??false
    let anyDrawn=false
    for(const b of this.boats){
      if(!b.shown)continue
      const {kind}=b.route,dx=b.x-eye.x,dz=b.z-eye.z
      const maxRange=cull?riverHorizon(kind,this.mobile,flying):(kind==='motorboat'?1500:horizon)
      const d2=dx*dx+dz*dz
      if(d2>maxRange*maxRange)continue
      const d=Math.sqrt(d2),{length,beam}=hulls[kind]
      // Reject off-screen boats before sampling world.height, building matrices,
      // or dirtying GPU instance buffers.
      if(frustum){
        cullSphere.center.set(b.x,(b.y||this.water.world.height(b.x,b.z))+4,b.z)
        cullSphere.radius=length+(d<900?70:50)
        if(!frustum.intersectsSphere(cullSphere))continue
      }
      anyDrawn=true
      const entry=d>limit+(kind==='motorboat'?0:120)?this.farPools[kind]:this.nearPools[kind]
      const {paint,trim,glass,flag}=entry
      this.pose3(b,seconds,sky)
      const i=paint.count++
      trim.count++
      paint.setMatrixAt(i,this.pose);trim.setMatrixAt(i,this.pose)
      if(glass){glass.setMatrixAt(i,this.pose);glass.count=paint.count}
      if(flag){flag.setMatrixAt(i,this.pose);flag.count=paint.count}
      if(recolor(paint.instanceColor!,i,tint.set(paints[kind][b.seed%paints[kind].length])))entry.colorDirty=true
      if(d<900)this.wakes.add(this.spot.makeRotationY(Math.PI/2-b.yaw).setPosition(b.x,b.y,b.z),b.speed,b.curve,beam,length)
      if(night)for(const [x,y,z,size,red,green,blue] of lights[kind]){
        const {x:u,y:h,z:v}=this.point.set(x,y,z).applyMatrix4(this.pose),n=this.lamps.count++
        this.lamps.setMatrixAt(n,this.spot.makeScale(size,size,size).setPosition(u,h,v))
        this.lamps.setColorAt(n,tint.setRGB(red,green,blue))
      }
    }
    this.group.visible=anyDrawn
    for(const p of this.pools.values()){
      const n=p.paint.count,show=n>0
      p.paint.visible=p.trim.visible=show
      if(p.glass)p.glass.visible=show
      if(p.flag)p.flag.visible=show
      if(!show)continue
      uploadFrom0(p.paint.instanceMatrix,n*16)
      uploadFrom0(p.trim.instanceMatrix,n*16)
      if(p.glass)uploadFrom0(p.glass.instanceMatrix,n*16)
      if(p.flag)uploadFrom0(p.flag.instanceMatrix,n*16)
      if(p.colorDirty)uploadFrom0(p.paint.instanceColor!,n*3)
    }
    this.wakes.end()
    this.lamps.visible=this.lamps.count>0
    if(this.lamps.visible){
      uploadFrom0(this.lamps.instanceMatrix,this.lamps.count*16)
      if(this.lamps.instanceColor)uploadFrom0(this.lamps.instanceColor,this.lamps.count*3)
    }
  }
  private pose3(b:Afloat,seconds:number,sky:Weather){
    const {length}=hulls[b.route.kind],w=this.water.world
    b.y=w.height(b.x,b.z)
    swell(b.x,b.z,seconds+b.seed,length*2,raining(sky.weather)?1.8:1,this.sway)
    const small=b.route.kind==='motorboat'
    // A planing runabout lifts its bow and leans into the turn.
    this.tilt.set(this.sway.roll+(small?1:.12)*b.speed*b.speed*b.curve/9.81*.55,Math.PI/2-b.yaw,this.sway.pitch+(small?.012*Math.max(0,b.speed-4):0))
    this.pose.makeRotationFromEuler(this.tilt).setPosition(b.x,b.y+this.sway.y+(small?.05:0),b.z)
  }
  // Used by the player's boat. The hull is a capsule along its keel.
  obstacle=(x:number,z:number,r:number)=>this.at(x,z,r)!==undefined
  at(x:number,z:number,r:number){
    for(const b of this.boats){
      if(!b.shown)continue
      const {length,beam}=hulls[b.route.kind],dx=x-b.x,dz=z-b.z
      if(Math.abs(dx)>length+beam+r||Math.abs(dz)>length+beam+r)continue
      const u=Math.sin(b.yaw),v=-Math.cos(b.yaw),k=length-beam,along=Math.max(-k,Math.min(k,dx*u+dz*v))
      if(Math.hypot(dx-u*along,dz-v*along)<beam+r)return b
    }
  }
  dispose(){
    for(const {paint,trim,glass,flag} of this.pools.values()){
      // Every flag of the city shares the cloth material, so it stays.
      flag?.geometry.dispose();flag?.dispose()
      for(const m of [paint,trim,glass])if(m){
        m.geometry.dispose();m.dispose();(m.material as T.Material).dispose()
      }
    }
    this.wakes.dispose()
    ;(this.lamps.material as T.Material).dispose();this.lamps.dispose()
    this.group.removeFromParent()
  }
}
const tint=new T.Color()

import type {Player} from './motion.ts'
import type {World} from './geography.ts'
import {clamp} from './planar.ts'
import type {Pose} from './cityWire.ts'

export function openWater(w:World,x:number,z:number,y:number){
  return w.wet(x,z,y)&&!w.pierStep(x,z)&&w.riverside(x,z)
}

type Launch={u:number;v:number;speed:number;up:number}
type Origin={x:number;y:number;z:number;yaw:number}
export function releaseAngle(pitch:number){
  // Looking a little down at the water gives a low sidearm throw.
  return clamp((pitch+.148)*.55,-.32,.42)
}

export function stoneTarget(p:Player,charge=0){
  if(p.drive||p.seat||p.swim||p.trip||p.ride||p.passage||p.roof||p.craft?.active||
    p.inClub||p.belowStreet||p.vault||p.clubAction||Math.abs(p.vertical)>.05)return
  const u=Math.sin(p.yaw),v=-Math.cos(p.yaw),w=p.world
  const speed=16+9*charge,up=speed*Math.tan(releaseAngle(p.pitch))
  // Find the first contact with the pool, including the height of a quay.
  const x=p.x+8*u,z=p.z+8*v
  if(!openWater(w,x,z,p.y))return
  const surface=w.height(x,z),drop=p.y+1.1-surface
  if(drop<.6||drop>3.5)return
  const time=(up+Math.sqrt(up*up+19.62*drop))/9.81
  const range=speed*time
  if(!openWater(w,p.x+u*range,p.z+v*range,surface))return
  for(let d=.5;d<Math.min(range,8);d+=.5){
    const t=d/speed,a=p.x+u*d,b=p.z+v*d
    if(w.ground(a,b,p.y)>p.y+1.1+t*(up-4.905*t)||!p.free(a,b,false,p.yaw,true))return
  }
  return {u,v,speed,up}
}

export class SkippingStone{
  x=0;y=0;z=0
  skips=0
  private flight?:Launch
  private delay=0
  get airborne(){return !!this.flight}
  get released(){return this.delay<=0}
  launch(p:Origin,f:Launch){
    this.flight={...f}
    this.skips=0;this.delay=.12
    this.x=p.x;this.y=p.y+1.1;this.z=p.z
  }
  throw(p:Player,charge=0){
    if(this.flight)return false
    const f=stoneTarget(p,charge)
    if(!f)return false
    this.launch(p,f)
    return true
  }
  step(w:World,dt:number,splash:(x:number,y:number,z:number,power:number)=>void){
    const f=this.flight
    if(!f)return
    const wait=Math.min(this.delay,dt)
    this.delay-=wait;dt-=wait
    while(dt>1e-9){
      const t=Math.min(dt,1/120)
      dt-=t
      this.x+=f.u*f.speed*t;this.z+=f.v*f.speed*t
      this.y+=t*(f.up-4.905*t);f.up-=9.81*t
      const surface=w.height(this.x,this.z)
      if(this.y>surface+1e-6)continue
      if(!openWater(w,this.x,this.z,surface)||Math.abs(this.y-surface)>.25){
        this.flight=undefined
        return
      }
      this.y=surface
      splash(this.x,surface,this.z,f.speed*.17)
      // A steep impact sheds more forward speed. Count only launches
      // back out of the water, never the last splash as the stone sinks.
      const slope=-f.up/f.speed
      if(f.speed<7||slope>.48){
        this.flight=undefined
        return
      }
      this.skips++
      f.up=Math.min(3.6,-f.up*.69)
      f.speed*=.87-.24*slope
    }
  }
}

// Same validated pose counters as carousel pushes. Repeat the launch for
// a few samples so losing one packet cannot swallow the whole throw.
export class StoneGame extends SkippingStone{
  readonly nearby=new Map<string,SkippingStone>()
  private seen=new Map<string,number>()
  private serial=0
  private message?:{seat:number;sip:number;cheer:number}
  private until=0
  private start=0
  holding?:string|number
  gesture=1
  power=0
  best=0
  result=0
  record=false
  constructor(){
    super()
    try{this.best=clamp(parseInt(localStorage.getItem('zp-stone-best')??'0',10)||0,0,99)}catch{/* private mode */}
  }
  charge(now:number){return this.holding===undefined?0:clamp((now-this.start)/1100,0,1)}
  begin(id:string|number,now:number){
    if(this.holding!==undefined||this.airborne)return
    this.holding=id;this.start=now;this.result=0
  }
  cancel(){this.holding=undefined}
  finish(p:Player,id:string|number,now:number){
    if(this.holding!==id)return
    const charge=this.charge(now)
    this.cancel()
    return this.throw(p,charge)
  }
  override launch(p:Origin,f:Launch){
    super.launch(p,f)
    const charge=(f.speed-16)/9
    this.power=charge;this.gesture=0;this.result=0;this.record=false
    this.serial=(this.serial+1)%100
    // Preserve aim even if the thrower turns before the next pose.
    const angle=Math.atan2(f.up,f.speed)
    const direction=Math.atan2(f.u,-f.v)
    this.message={seat:2400+this.serial,sip:Math.round((direction/Math.PI+1)*499.5),
      cheer:Math.round(charge*19)*50+Math.round((angle+.32)*49/.74)}
    this.until=performance.now()+700
  }
  tick(dt:number){
    this.gesture+=dt
    this.result=Math.max(0,this.result-dt)
  }
  score(){
    this.result=3
    this.record=this.skips>this.best
    if(!this.record)return
    this.best=this.skips
    try{localStorage.setItem('zp-stone-best',String(this.best))}catch{/* session only */}
  }
  fields(now:number){return now<this.until?this.message:undefined}
  receive(name:string,p:Pose,me:Origin){
    const {seat,sip,cheer}=p
    if(p.model!==-1||seat===undefined||seat<2400||seat>=2500||sip===undefined||cheer===undefined||
      this.seen.get(name)===seat)return
    this.seen.set(name,seat)
    if(Math.hypot(p.x-me.x,p.z-me.z)>100||this.nearby.size>=12||this.nearby.has(name))return
    const stone=new SkippingStone()
    const yaw=(sip/499.5-1)*Math.PI,speed=16+9*Math.floor(cheer/50)/19
    stone.launch(p,{u:Math.sin(yaw),v:-Math.cos(yaw),speed,up:speed*Math.tan((cheer%50)*.74/49-.32)})
    this.nearby.set(name,stone)
  }
  leave(name:string){this.nearby.delete(name);this.seen.delete(name)}
  clear(){this.nearby.clear();this.seen.clear();this.message=undefined}
}

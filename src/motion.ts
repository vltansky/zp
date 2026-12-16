import {mouthAt,Walkway} from './underpass.ts'
import {World,clamp,distance} from './geography.ts'
import type {Place,Point} from './types.ts'
export class Player {
  x=0;z=0;y=0;yaw=0;pitch=0;speed=0;vertical=0;steer=0;side=0;drive=false;view=0
  rear=false;model=1;shiftDelay=0;slip=0
  world:World
  passage?:Walkway
  belowStreet=false
  people:(x:number,z:number,r:number,y:number)=>boolean=()=>false
  obstacle:(x:number,z:number,r:number)=>boolean=()=>false
  constructor(w:World){this.world=w}
  free(x:number,z:number,driving=this.drive,yaw=this.yaw){
    if(!driving){
      if(this.passage){
        const step=this.passage.sample(x,z)
        if(step)return !this.people(x,z,.32,step.y)&&(!step.top||!this.obstacle(x,z,.32))
        if(!this.passage.exit(x,z))return false
      }else if(mouthAt(x,z))return !this.obstacle(x,z,.32)
    }
    const r=driving?.93:.32
    for(const off of (driving?[0,1.17,-1.17]:[0])){
      const px=x+Math.sin(yaw)*off,pz=z-Math.cos(yaw)*off
      if(this.world.wall(px,pz,r)||this.obstacle(px,pz,r)||this.world.wet(px,pz))return false
    }
    return true
  }
  place(p:Place) {
    this.shiftDelay=this.slip=0
    this.passage=undefined;this.belowStreet=false
    this.drive=false;this.speed=this.vertical=this.side=this.steer=this.view=0
    this.x=p.p[0];this.z=p.p[1]
    this.yaw=Math.atan2(p.target[0]-this.x,this.z-p.target[1])
    this.pitch=p.id==='college'?.184:p.id==='island'?.22:p.id==='bulvar'?.10:p.id==='station'?.15:p.id==='home'?.218:p.id==='damba'?-.016:p.id==='balka'?-.05:.07
    if(!this.free(this.x,this.z)){
      for(let i=1;i<=1800;i++){
        const x=this.x+.65*Math.sqrt(i)*Math.sin(2.4*i),z=this.z+.65*Math.sqrt(i)*Math.cos(2.4*i)
        if(this.free(x,z)){this.x=x;this.z=z;break}
      }
    }
    this.y=this.world.ground(this.x,this.z)
  }
  toggle() {
    if(this.passage)return false
    this.shiftDelay=this.slip=0
    this.view=0;this.speed=this.steer=this.side=this.vertical=0
    if(this.drive){
      this.drive=false
      for(const n of [1.45,-1.45,0]){
        const x=this.x+n*Math.cos(this.yaw),z=this.z+n*Math.sin(this.yaw)
        if(this.free(x,z)){this.x=x;this.z=z;break}
      }
    }else{
      const loc:Point=[this.x,this.z]
      const {edge,d,q}=this.world.street(...loc,false,true)
      let a=this.yaw
      if(edge&&d<edge.r.w/2+4){
        a=Math.atan2(edge.b[0]-edge.a[0],edge.a[1]-edge.b[1])
        if(!edge.r.oneway&&Math.cos(this.yaw-a)<0)a+=Math.PI
      }
      const candidates:Point[]=edge&&distance(q,loc)<edge.r.w/2+4?[[q[0]+Math.cos(a)*edge.r.w*.19,q[1]+Math.sin(a)*edge.r.w*.19],q,loc]:[loc]
      const p=candidates.find(([x,z])=>this.free(x,z,true,a))
      if(!p)return false
      this.x=p[0];this.z=p[1];this.yaw=a;this.drive=true
    }
    this.y=this.world.ground(this.x,this.z,this.y);this.pitch=-.035
    return true
  }
  tick(dt:number,f:number,s:number,fast:boolean,brake:boolean,wet:boolean) {
    const w=this.world
    if(this.drive){
      const {edge,d}=w.street(this.x,this.z,false,true)
      const paved=edge&&d<=edge.r.w*.5+.4
      const grade=w.ground(this.x+Math.sin(this.yaw),this.z-Math.cos(this.yaw),this.y)-this.y
      const speed=Math.abs(this.speed),stopping=f*this.speed<0
      const grip=(wet?.78:1)*(paved?1:.73)
      const drag=(paved?.62:2.4)+speed**2*(paved?.0036:.032)
      this.shiftDelay=Math.max(0,this.shiftDelay-dt)
      if(!f)this.shiftDelay=0
      if(brake||stopping){
        this.speed-=Math.sign(this.speed)*Math.min(speed,dt*((brake?10:13)*grip+drag))
        if(!this.speed&&stopping)this.shiftDelay=.18
      }else if(!this.shiftDelay){
        const torque=f<0?4:7.4-.083*speed
        this.speed+=dt*(f*torque*Math.sqrt(grip)-clamp(grade,-.3,.3)*8)
        this.speed-=Math.sign(this.speed)*Math.min(Math.abs(this.speed),dt*drag)
      }
      this.speed=clamp(this.speed,-9,36)
      const drift=brake?clamp((speed-3)/7,0,1):0
      this.slip+=(drift-this.slip)*(1-Math.exp(-dt*(brake?12:6)*grip))
      this.steer+=(s*.57/(1+.009*speed**2)-this.steer)*(1-Math.exp(-dt*(s?8:13)))
      const turn=clamp(this.speed*Math.tan(this.steer)/2.56,-1.2,1.2)*(1+.85*this.slip)*dt
      // Retain part of the old velocity across a turn. Rear grip recovers
      // gradually so releasing the handbrake doesn't snap the car straight.
      if(this.free(this.x,this.z,true,this.yaw+turn)){
        this.yaw+=turn
        this.side-=this.speed*turn*(.16+.84*this.slip)
      }
      const limit=Math.abs(this.speed)*.68
      this.side=clamp(this.side*Math.exp(-dt*grip*(13-11*this.slip)),-limit,limit)
    }else{
      // Advance roughly two treads per second. Smooth the speed change at
      // the landing instead of playing a pavement stride through the steps.
      const run=this.passage?.run(this.x,this.z)
      const pace=run?run.f.tread*(fast?3.72:2.34):fast?4.6:1.86
      const factor=pace/Math.max(1,Math.hypot(f,s)),accel=1-Math.exp(-dt*13)
      this.speed+=(f*factor-this.speed)*accel;this.side+=(s*factor-this.side)*accel
      if(brake&&this.y<=w.ground(this.x,this.z,this.y)+.002)this.vertical=3.65
    }
    const dx=(this.speed*Math.sin(this.yaw)+this.side*Math.cos(this.yaw))*dt
    const dz=(-this.speed*Math.cos(this.yaw)+this.side*Math.sin(this.yaw))*dt
    if((dx||dz)&&this.free(this.x+dx,this.z+dz)){
      this.x+=dx;this.z+=dz
    }else if(this.drive)this.speed=this.side=this.slip=0
    else if(dx||dz){
      if(this.free(this.x+dx,this.z))this.x+=dx
      else if(this.free(this.x,this.z+dz))this.z+=dz
    }
    if(!this.drive){
      const next=this.passage?undefined:mouthAt(this.x,this.z)
      if(next)this.passage=new Walkway(next,w.height)
      const step=this.passage?.sample(this.x,this.z)
      if(step){
        this.y=step.y;this.vertical=0
        this.belowStreet=this.y<w.height(this.x,this.z)-1.95
        return
      }
      this.passage=undefined;this.belowStreet=false
    }
    const floor=w.ground(this.x,this.z,this.y)
    this.vertical-=dt*9.81;this.y+=this.vertical*dt
    if(this.y<floor||this.drive){this.vertical=0;this.y=floor}
  }
}

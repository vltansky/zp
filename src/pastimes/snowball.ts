import {clamp} from '../geography.ts'
import type {Player} from '../motion.ts'
import type {Pose} from '../cityWire.ts'
import {afoot,facing,solid,type Hitting} from './solid.ts'

// Rules of the throw, without a scene. A throw travels to the other players as
// a free chair number after the skipping stones (2400 to 2499), with the aim in
// the two counters, and everybody flies the same ball at home.
const first=2500,tau=Math.PI*2,gap=.42
export type Hit={x:number;y:number;z:number;nx:number;ny:number;nz:number;speed:number;what:'ground'|'wall'|'body'|'car'|'water'}
export type Aim={yaw:number;pitch:number;power:number}
type Origin={x:number;y:number;z:number}

/** Rounded the way it travels, so that both ends see the same flight. */
export function packed(a:Aim){
  const turn=((a.yaw%tau)+tau)%tau
  return {sip:Math.round(turn/tau*1000)%1000,cheer:Math.round(clamp(a.power,0,1)*9)*100+Math.round(clamp((a.pitch+.9)/2,0,1)*99)}
}
export const unpacked=({sip,cheer}:{sip:number;cheer:number}):Aim=>
  ({yaw:sip*tau/1000,power:Math.floor(cheer/100)/9,pitch:cheer%100/99*2-.9})

export class Snowball{
  x:number;y:number;z:number;vx:number;vy:number;vz:number
  age=0;gone=false
  /** Leaves the hand a moment after the swing starts. */
  delay=.12
  readonly mine:boolean;readonly from?:string
  constructor(p:Origin,a:Aim,mine:boolean,from?:string){
    const speed=13+10*a.power,rise=a.pitch+.09,flat=speed*Math.cos(rise)
    this.mine=mine;this.from=from
    this.vx=flat*Math.sin(a.yaw);this.vz=-flat*Math.cos(a.yaw);this.vy=speed*Math.sin(rise)
    this.x=p.x+.35*Math.sin(a.yaw)+.2*Math.cos(a.yaw);this.y=p.y+1.55;this.z=p.z-.35*Math.cos(a.yaw)+.2*Math.sin(a.yaw)
  }
  step(p:Hitting,dt:number,touch:(ball:Snowball)=>Hit['what']|undefined):Hit|undefined{
    const wait=Math.min(this.delay,dt)
    this.delay-=wait;dt-=wait
    while(dt>1e-9&&!this.gone){
      const t=Math.min(dt,1/90)
      dt-=t;this.age+=t
      this.x+=this.vx*t;this.z+=this.vz*t
      this.y+=t*(this.vy-4.905*t);this.vy-=9.81*t
      const speed=Math.hypot(this.vx,this.vy,this.vz),{x,y,z}=this
      const hit=(what:Hit['what'],nx=0,ny=1,nz=0):Hit=>{this.gone=true;return {x,y,z,nx,ny,nz,speed,what}}
      const body=touch(this)
      if(body){
        const k=Math.hypot(this.vx,this.vz)||1
        return hit(body,-this.vx/k,0,-this.vz/k)
      }
      const floor=p.world.ground(x,z,y)
      if(y<=floor){
        this.y=floor
        return {...hit(p.world.wet(x,z,y)?'water':'ground'),y:floor}
      }
      if(this.age>.03&&solid(p,x,y,z)){
        const [u,v]=facing(p,x-this.vx*t,y,z-this.vz*t,this.vx,this.vz)
        return hit('wall',u,0,v)
      }
      if(this.age>6)this.gone=true
    }
  }
}

export class Snowballs{
  readonly flying:Snowball[]=[]
  // Read by stoneArm.ts, which swings the arm for a stone as well.
  holding?:string|number
  gesture=1
  power=0
  private start=0
  private wait=0
  private serial=0
  private message?:{seat:number;sip:number;cheer:number}
  private until=0
  private seen=new Map<string,number>()
  ready(p:Player){return afoot(p)&&(this.holding!==undefined||this.wait<=0)}
  charge(now:number){return this.holding===undefined?0:clamp((now-this.start)/900,0,1)}
  begin(id:string|number,now:number){if(this.holding===undefined){this.holding=id;this.start=now}}
  cancel(){this.holding=undefined}
  throw(p:Player,power:number,now:number){
    if(!afoot(p)||this.wait>0)return false
    const note=packed({yaw:p.yaw+p.view,pitch:p.pitch,power}),aim=unpacked(note)
    this.power=power;this.gesture=0;this.wait=gap
    this.flying.push(new Snowball(p,aim,true))
    this.serial=(this.serial+1)%100
    this.message={seat:first+this.serial,...note};this.until=now+600
    return true
  }
  tick(dt:number){this.gesture+=dt;this.wait=Math.max(0,this.wait-dt)}
  fields(now:number){return now<this.until?this.message:undefined}
  receive(name:string,p:Pose,me:Origin){
    const {seat,sip,cheer}=p
    if(p.model!==-1||seat===undefined||seat<first||seat>=first+100||sip===undefined||cheer===undefined||this.seen.get(name)===seat)return
    this.seen.set(name,seat)
    if(Math.hypot(p.x-me.x,p.z-me.z)>90||this.flying.length>=24)return
    this.flying.push(new Snowball(p,unpacked({sip,cheer}),false,name))
  }
  leave(name:string){this.seen.delete(name)}
  clear(){this.seen.clear();this.message=undefined;this.flying.length=0}
}

/** The first person the ball touches. */
export const hitBody=<W extends Origin&{scale?:number}>(b:Origin,people:readonly W[])=>
  people.find(w=>(w.x-b.x)**2+(w.z-b.z)**2<.1&&b.y>w.y&&b.y<w.y+1.86*(w.scale??1))

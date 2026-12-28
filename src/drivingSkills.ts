import type {Player} from './motion.ts'
import {hits,type Motorist,type Traffic} from './traffic.ts'

type Encounter={frame:number;x:number;z:number;close:boolean;done:boolean}
type Road=Pick<Traffic,'cars'|'apart'>
const windowSeconds=4
const recordKey='zp-driving-best'

// Relative motion over the last frame, sampled against the same rounded
// footprints as traffic collisions. At 30 fps oncoming cars can move several
// metres relative to the driver. A close pass must clear the rear bumper too.
export class Passes{
  private seen=new WeakMap<Motorist,Encounter>()
  private frame=0
  check(p:Player,road:Road,dt:number){
    const frame=++this.frame
    if(p.speed<12)return 0
    const u=Math.sin(p.yaw),v=-Math.cos(p.yaw)
    let count=0
    for(const car of road.cars){
      const x=car.x-p.x,z=car.z-p.z
      if(Math.abs(x)>20||Math.abs(z)>20||car.knock||car.speed<1)continue
      const dot=u*car.u+v*car.v,along=x*u+z*v
      if(Math.abs(dot)<.8||p.speed-dot*car.speed<5||Math.abs(x*v-z*u)>6||road.apart(car,p.y))continue
      let pass=this.seen.get(car)
      if(pass?.done)continue
      if(!pass||pass.frame!==frame-1){
        if(along>4)this.seen.set(car,{frame,x,z,close:false,done:false})
        continue
      }
      const dx=x-pass.x,dz=z-pass.z,distance=Math.hypot(dx,dz)
      pass.frame=frame;pass.x=x;pass.z=z
      if(distance>(p.speed+Math.abs(p.side)+car.speed)*dt+1.5){this.seen.delete(car);continue}
      if(along>9)continue
      const steps=Math.max(1,Math.ceil(distance/.35))
      let near=false
      for(let i=steps-1;i>=0;i--){
        const a=x-dx*i/steps,b=z-dz*i/steps
        near=false
        for(const d of [-1.17,0,1.17]){
          const px=car.x-a+d*u,pz=car.z-b+d*v
          if(hits(car,px,pz,.93)){pass.done=true;break}
          if(hits(car,px,pz,1.83))near=true
        }
        if(pass.done)break
        if(near&&Math.abs(a*u+b*v)<1)pass.close=true
      }
      if(!pass.done&&pass.close&&along< -4&&!near){
        pass.done=true
        count++
      }
    }
    return count
  }
}

export class DrivingSkills{
  private passes=new Passes()
  private pose=-1
  private model=-1
  private contacts=0
  private exits=0
  private duration=0
  private blocked=false
  private timer=0
  private notice=0
  private chain=0
  private pending=0
  points=0
  multiplier=1
  label=''
  best=0
  gain=0
  private get nextMultiplier(){return Math.min(5,1+this.chain*.5)}
  get preview(){return Math.round(this.pending*this.nextMultiplier)}
  get remaining(){return this.timer/windowSeconds}
  get visible(){return this.notice>0||this.timer>0||this.duration>=.15}
  constructor(){
    try{this.best=Number(localStorage.getItem(recordKey))||0}catch{/* Session only. */}
  }
  reset(){
    if(this.pose===-1)return
    this.pose=-1
    this.passes=new Passes()
    this.chain=this.timer=this.notice=this.points=this.pending=this.duration=this.gain=0
    this.label=''
    this.multiplier=1
  }
  private award(label:string,base:number){
    if(!this.chain)this.points=0
    this.multiplier=this.nextMultiplier
    this.chain++
    this.label=label
    this.gain=Math.round(base*this.multiplier)
    this.points+=this.gain
    this.timer=windowSeconds
    this.notice=0
  }
  frame(p:Player,road:Road,dt:number){
    if(this.pose!==p.poseVersion||this.model!==p.model){
      this.reset()
      this.pose=p.poseVersion;this.model=p.model
      this.contacts=p.contacts;this.exits=p.driftExits
      this.blocked=p.driftingFor>0
    }
    this.notice=Math.max(0,this.notice-dt)
    if(p.contacts!==this.contacts||p.impactDelay>0||p.touching){
      if(this.blocked&&!this.chain&&this.contacts===p.contacts)return
      const lost=this.chain>0||this.duration>=.15
      this.reset()
      this.pose=p.poseVersion;this.model=p.model
      this.contacts=p.contacts;this.exits=p.driftExits;this.blocked=true
      if(lost){this.label='Серію перервано';this.notice=1.2}
      return
    }
    if(!this.notice&&!this.chain){this.points=0;this.multiplier=1;this.label=''}
    const duration=p.driftingFor
    if(duration<this.duration&&p.driftExits===this.exits){
      if(this.duration>=.15&&!this.chain){
        this.label='Дрифт не зараховано'
        this.notice=1
      }
      this.pending=0
    }
    if(!this.blocked&&duration>this.duration){
      this.pending+=(duration-this.duration)*(90+4*p.speed+16*Math.abs(p.side))
    }
    if(p.driftExits!==this.exits&&this.pending>0)this.award('Дрифт',this.pending)
    this.exits=p.driftExits
    if(!duration){this.pending=0;this.blocked=false}
    this.duration=this.blocked?0:duration
    const passes=this.passes.check(p,road,dt)
    for(let i=0;i<passes;i++)this.award('Впритул',150)
    if(this.timer>0&&this.duration<.15){
      this.timer=Math.max(0,this.timer-dt)
      if(!this.timer){
        this.label='Серію завершено'
        if(this.points>this.best){
          this.best=this.points
          this.label='Новий рекорд'
          try{localStorage.setItem(recordKey,String(this.best))}catch{/* Session only. */}
        }
        this.chain=this.gain=0;this.notice=2
      }
    }
  }
}

export function drivingHud(){
  const score=new DrivingSkills()
  const panel=document.createElement('div')
  panel.id='drivingSkills'
  panel.hidden=true
  panel.innerHTML='<span></span><strong></strong><b></b><small></small><i></i>'
  document.getElementById('ui')!.append(panel)
  const [label,points,multi,record,bar]=Array.from(panel.children) as HTMLElement[]
  let last=''
  return (p:Player,road:Road,dt:number,enabled:boolean,paused:boolean)=>{
    if(!enabled)score.reset()
    else if(!paused)score.frame(p,road,dt)
    const hidden=paused||!score.visible
    if(panel.hidden!==hidden)panel.hidden=hidden
    if(hidden)return
    const preview=score.preview
    const text=preview?'Вирівняйте авто · +'+preview:score.label+(score.gain?' +'+score.gain:'')
    const key=text+'/'+score.points+'/'+score.best+'/'+score.multiplier
    if(last!==key){
      last=key
      label.textContent=text
      points.textContent=score.points?String(score.points):''
      multi.textContent=score.multiplier>1?'×'+score.multiplier.toFixed(1):''
      record.textContent=score.best?'Рекорд '+score.best:''
    }
    bar.style.transform='scaleX('+score.remaining+')'
  }
}

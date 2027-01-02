import type {Controls} from './control.ts'
import {tr} from './i18n.ts'
import type {Player} from './motion.ts'
import {patrolModel,responseModel} from './response.ts'
import {aim,lanesNear,Nearby} from './pursuit.ts'
import {phase} from './signalPlan.ts'
import {telemetry} from './telemetry.ts'
import type {Motorist,Traffic} from './traffic.ts'

// A patrol already in the traffic that sees the player break a rule turns on
// its siren and asks them to pull over. Whoever drives on is chased until they
// stop or stay out of sight. See docs/traffic.md.
export type Offence='ram'|'red'|'wrong'|'speed'
export type Ending='warned'|'fined'|'caught'|'escaped'|'lost'
type Driver=Pick<Player,'x'|'z'|'yaw'|'speed'|'contacts'|'poseVersion'|'drive'>&{y?:number;ghost?:boolean}
type Spot={x:number;z:number}
type Event={at:'seen'}|{at:'signal';offence:Offence}|{at:'again'}|{at:'chase'}|{at:'hidden';left:number}|{at:'found'}|{at:'talk';offence:Offence}|{at:'end';ending:Ending;offence:Offence}

// Metres from which a patrol notices, and seconds between two looks for one.
const sight=60,look=.25
// 100 km/h and how long a driver gets away with each thing, seconds.
const fast=27.8,fastFor=1.5,wrongFor=2.5
// Seconds of driving on, or metres, after which the patrol gives chase.
const patience=8,gone=90
// A chase: metres a patrol sees, seconds out of sight that end it, and the
// longest it lasts. Another patrol within `call` metres joins, two at most.
const view=120,hide=20,longest=180,call=220
// Seconds a stopped player waits for a patrol that is stuck in traffic.
const wait=20
const talk=5.5,rest=45

export class PatrolStop{
  car?:Motorist
  offence?:Offence
  talking=false
  private traffic:Traffic
  private witness?:Motorist
  private next=0
  private quiet=6
  private contacts=-1
  private pose=-1
  private x=0
  private z=0
  private pace=0
  private quick=0
  private wrong=0
  private driven=0
  private stood=0
  private left=0
  private reminded=false
  private stops=0
  // Cars in the chase, when each may turn round again, and its state.
  private units:{car:Motorist;turn:number;left:number;stuck:number}[]=[]
  private goals:ReturnType<typeof lanesNear>=new Map()
  private nearby?:Nearby
  private think=0
  private peek=0
  private time=0
  private unseen=0
  private told=0
  get chasing(){return this.units.length>0}
  constructor(traffic:Traffic){this.traffic=traffic}
  // Back to ordinary traffic.
  release(){
    if(this.car)this.car.dash=undefined
    for(const u of this.units)u.car.dash=undefined
    this.units=[]
    this.car=this.witness=this.offence=undefined
    this.talking=false
    this.quick=this.wrong=0
    this.contacts=-1
  }
  private find(p:Driver){
    let best:Motorist|undefined,near=sight
    const u=Math.sin(p.yaw),v=-Math.cos(p.yaw)
    for(const c of this.traffic.cars){
      const d=Math.hypot(c.x-p.x,c.z-p.z)
      if(d>=near||c.dash||!c.lane||responseModel(c)!==patrolModel||this.traffic.apart(c,p.y))continue
      // It has to be able to come after the player.
      const same=c.u*u+c.v*v
      if(same<.3&&(same>-.3||!this.traffic.canTurnBack(c)))continue
      near=d;best=c
    }
    return best
  }
  private sees(c:Motorist,p:Spot){
    const world=this.traffic.place,d=Math.hypot(p.x-c.x,p.z-c.z),n=Math.ceil(d/3)
    for(let i=1;i<n;i++)if(world.wall(c.x+(p.x-c.x)*i/n,c.z+(p.z-c.z)*i/n,.2,undefined,false,undefined,false))return false
    return true
  }
  private ran(p:Driver){
    const lights=this.traffic.place.signals
    if(!lights||p.speed<4)return false
    const u=Math.sin(p.yaw),v=-Math.cos(p.yaw)
    for(const stops of lights.stops.values())for(const s of stops){
      const dx=p.x-s.center[0],dz=p.z-s.center[1],l=s.lane
      if(Math.abs(dx)>20||Math.abs(dz)>20||l.u*u+l.v*v<.8)continue
      if(Math.abs(dz*l.u-dx*l.v)>s.width/2+.5)continue
      const now=dx*l.u+dz*l.v,before=(this.x-s.center[0])*l.u+(this.z-s.center[1])*l.v
      if(before<0&&now>=0&&phase(lights.time,s.offset)==='red')return true
    }
    return false
  }
  private against(p:Driver){
    if(p.speed<5)return false
    const {edge}=this.traffic.place.street(p.x,p.z,false,true)
    if(!edge||edge.r.w<6)return false
    const dx=edge.b[0]-edge.a[0],dz=edge.b[1]-edge.a[1],len=Math.hypot(dx,dz)
    if(!len)return false
    const u=dx/len,v=dz/len,along=Math.sin(p.yaw)*u-Math.cos(p.yaw)*v
    if(Math.abs(along)<.9)return false
    const right=((p.z-edge.a[1])*u-(p.x-edge.a[0])*v)*Math.sign(along)
    if(Math.abs(right)>edge.r.w/2)return false
    return edge.r.oneway?along<0:right< -1.6
  }
  private offend(p:Driver,dt:number):Offence|undefined{
    const hit=this.contacts>=0&&p.contacts!==this.contacts&&this.pace>3
    if(hit&&this.traffic.cars.some(c=>c.knock&&(c.x-p.x)**2+(c.z-p.z)**2<49))return 'ram'
    if(this.ran(p))return 'red'
    this.wrong=this.against(p)?this.wrong+dt:0
    if(this.wrong>wrongFor)return 'wrong'
    this.quick=p.speed>fast?this.quick+dt:0
    if(this.quick>fastFor)return 'speed'
  }
  private end(ending:Ending):Event{
    const offence=this.offence!
    this.release()
    this.quiet=rest
    return {at:'end',ending,offence}
  }
  frame(p:Driver,dt:number):Event|undefined{
    // A jump on the map or back to the road is not driving through a red light.
    const moved=this.pose!==p.poseVersion||Math.hypot(p.x-this.x,p.z-this.z)>12
    const event=this.car?this.follow(p,dt,moved):moved?undefined:this.watch(p,dt)
    this.pose=p.poseVersion;this.contacts=p.contacts
    this.x=p.x;this.z=p.z;this.pace=Math.abs(p.speed)
    return event
  }
  private watch(p:Driver,dt:number):Event|undefined{
    this.quiet=Math.max(0,this.quiet-dt)
    if(this.quiet||p.ghost){this.witness=undefined;return}
    let fresh=false
    if((this.next-=dt)<=0){
      this.next=look
      const c=this.find(p)
      fresh=!!c&&!this.witness
      this.witness=c
    }
    const c=this.witness
    if(!c){this.quick=this.wrong=0;return}
    const offence=this.offend(p,dt)
    if(!offence||!this.sees(c,p))return fresh?{at:'seen'}:undefined
    this.car=c;this.offence=offence
    this.driven=this.stood=0;this.reminded=false
    c.dash={pace:c.speed,siren:true,patrol:true}
    return {at:'signal',offence}
  }
  private follow(p:Driver,dt:number,moved:boolean):Event|undefined{
    if(this.talking)return this.speak(p,dt)
    if(this.chasing)return this.chase(p,dt)
    const c=this.car!,dash=c.dash,dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz)
    if(moved||!dash||!this.traffic.cars.includes(c))return this.end('lost')
    const still=Math.abs(p.speed)<1
    const ahead=dx*c.u+dz*c.v
    // The lane, not the car: halfway round the car still points the old way.
    if(c.lane.u*Math.sin(p.yaw)-c.lane.v*Math.cos(p.yaw)< -.3&&ahead< -4&&!c.knock)this.traffic.turnBack(c)
    // Close up from behind and stop a car's length short. With the player still
    // behind or coming towards it, slow down and let them pass.
    dash.pace=ahead>0?Math.min(28,Math.max(0,(d-10)*.7)+(still?0:Math.max(0,p.speed)*.8)):still&&d<25?0:5
    if(still){
      this.stood+=dt
      if(this.stood>.6&&d<45&&c.speed<1&&(d<18||this.stood>4))return this.stopHere()
      return this.stood>wait?this.end('lost'):undefined
    }
    this.stood=0
    this.driven+=dt
    if(this.driven>patience||d>gone)return this.pursue()
    if(!this.reminded&&this.driven>patience/2){this.reminded=true;return {at:'again'}}
  }
  private stopHere():Event{
    this.talking=true;this.left=talk
    for(const c of [this.car!,...this.units.map(u=>u.car)])if(c.dash)c.dash.siren=false
    return {at:'talk',offence:this.offence!}
  }
  private speak(p:Driver,dt:number):Event|undefined{
    for(const c of [this.car!,...this.units.map(u=>u.car)])if(c.dash)c.dash.pace=0
    if(Math.abs(p.speed)>3){this.talking=false;return this.pursue()}
    if((this.left-=dt)>0)return
    const caught=this.chasing
    return this.end(caught?'caught':this.stops++?'fined':'warned')
  }
  private join(car:Motorist){
    car.dash={pace:car.speed,siren:true,patrol:true}
    this.units.push({car,turn:0,left:Infinity,stuck:0})
  }
  private pursue():Event{
    if(!this.chasing){this.join(this.car!);this.nearby??=new Nearby(this.traffic.lanes);this.time=this.unseen=this.told=0}
    for(const u of this.units)if(u.car.dash)u.car.dash.siren=true
    this.stood=this.think=this.peek=0
    return {at:'chase'}
  }
  private chase(p:Driver,dt:number):Event|undefined{
    // Another street network or a jump on the map. A nudge back onto the road
    // is part of the chase.
    this.units=this.units.filter(u=>u.car.dash&&this.traffic.cars.includes(u.car))
    if(!this.units.length||Math.hypot(p.x-this.x,p.z-this.z)>40)return this.end('lost')
    this.car=this.units[0].car
    const speed=Math.abs(p.speed),still=speed<1.5
    this.time+=dt
    if((this.think-=dt)<=0){
      // Close behind, a corner leaves no time to think twice a second.
      this.think=this.units.some(u=>Math.hypot(u.car.x-p.x,u.car.z-p.z)<70)?.12:.5
      this.goals=lanesNear(this.nearby!.at(p),p)
      if(this.units.length<2){
        const other=this.traffic.cars.find(c=>!c.dash&&!c.knock&&c.lane&&responseModel(c)===patrolModel&&Math.hypot(c.x-p.x,c.z-p.z)<call)
        if(other)this.join(other)
      }
      for(const u of this.units){
        const {left,turned}=aim(this.traffic,u.car,this.goals,p,u.turn<=this.time)
        u.left=left
        if(turned)u.turn=this.time+6
      }
    }
    let near=false
    for(const u of this.units){
      const c=u.car,d=Math.hypot(p.x-c.x,p.z-c.z),beside=this.goals.get(c.lane)
      u.left-=c.speed*dt
      // Gain on the player from afar, and only creep up from close behind: a
      // clean line through the corners has to be worth something.
      let pace=d>45?Math.min(31,Math.max(20,speed+6)):Math.min(speed+3,Math.max(0,(d-9-speed*.3)*.8+speed*.85))
      if(still)pace=Math.min(18,Math.max(0,(d-9)*.8))
      // The player is off the road: wait on it at the nearest place.
      if(beside&&beside.d>c.lane.road.w/2+3)pace=Math.min(13,Math.max(0,u.left-2)*.8)
      c.dash!.pace=pace
      u.stuck=c.speed<.5&&d>25&&pace>3?u.stuck+dt:0
      if(u.stuck>6&&!c.knock){u.stuck=0;u.turn=this.time+6;this.traffic.turnBack(c)}
      near||=c.speed<1.5&&(d<18||d<45&&this.stood>4&&this.sees(c,p))
    }
    this.stood=still?this.stood+dt:0
    if(this.stood>1.5&&near)return this.stopHere()
    if(this.time>longest)return this.end('escaped')
    this.unseen+=dt
    if((this.peek-=dt)<=0){
      this.peek=look
      if(this.units.some(u=>Math.hypot(u.car.x-p.x,u.car.z-p.z)<view&&this.sees(u.car,p))){
        const told=this.told
        this.unseen=this.told=0
        if(told)return {at:'found'}
      }
    }
    if(this.unseen>=hide)return this.end('escaped')
    // Say it after two seconds, then every five.
    if(this.unseen>2+this.told*5)return {at:'hidden',left:Math.ceil(hide-2-this.told++*5)}
  }
  // The player got out of the car, which stops nobody who sees them do it.
  leave(p:Spot):Event|undefined{
    if(!this.chasing)return
    return this.end(this.units.some(({car:c})=>Math.hypot(c.x-p.x,c.z-p.z)<45&&this.sees(c,p))?'caught':'escaped')
  }
}

const key='zp-patrols'
const order=()=>tr('Поліція: зупиніться праворуч!')
const reason=(o:Offence)=>o==='ram'?tr('Інспектор: «Ви щойно вдарили чуже авто»'):
  o==='red'?tr('Інспектор: «Ви проїхали на червоне»'):
  o==='wrong'?tr('Інспектор: «Ви їхали зустрічною смугою»'):
  tr('Інспектор: «Понад сто кілометрів на годину, а це місто»')

export function patrolStops(ui:Controls,traffic:Traffic){
  const stop=new PatrolStop(traffic)
  const box=document.getElementById('patrols') as HTMLInputElement
  try{box.checked=localStorage.getItem(key)!=='0'}catch{/* On for this tab. */}
  box.onchange=()=>{
    try{localStorage.setItem(key,box.checked?'1':'0')}catch{/* Keep the choice for this tab. */}
    telemetry?.used(box.checked?'on':'off','patrols')
  }
  let seconds=0
  return (p:Player,dt:number,enabled:boolean)=>{
    const on=enabled&&box.checked
    if(on&&stop.chasing)seconds+=dt
    const e=on?stop.frame(p,dt):box.checked&&!p.drive?stop.leave(p):undefined
    if(!on)stop.release()
    if(!e)return
    if(e.at==='seen')telemetry?.used('patrol','near')
    else if(e.at==='signal'){telemetry?.used('patrol-signal',e.offence);ui.toast(order(),5000)}
    else if(e.at==='again')ui.toast(order(),4000)
    else if(e.at==='chase'){seconds=0;telemetry?.used('patrol-chase','start');ui.toast(tr('Погоня! Зупиніться або сховайтеся від патруля'),4500)}
    else if(e.at==='hidden')ui.toast(tr('Патруль вас не бачить. Не показуйтеся ще')+' '+e.left+' '+tr('с'),5200)
    else if(e.at==='found')ui.toast(tr('Патруль знову вас бачить!'),2500)
    else if(e.at==='talk')ui.toast(reason(e.offence),talk*1000)
    else{
      telemetry?.used('patrol-end',e.ending)
      if(e.ending==='warned')ui.toast(tr('Цього разу попередження. Гарної дороги!'),3500)
      else if(e.ending==='fined')ui.toast(tr('Цього разу штраф. Їдьте обережніше'),3500)
      else if(e.ending==='caught')ui.toast(tr('Вас наздогнали. Штраф за порушення і за втечу'),4000)
      else if(e.ending==='escaped')ui.toast(tr('Ви відірвалися від патруля'),3500)
      // How long the chase was, by the half minute.
      if(seconds)telemetry?.used('patrol-chase',e.ending+'-'+Math.min(180,Math.ceil(seconds/30)*30))
      seconds=0
    }
  }
}

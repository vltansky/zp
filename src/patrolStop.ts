import type {Controls} from './control.ts'
import {tr} from './i18n.ts'
import type {Player} from './motion.ts'
import {patrolModel,responseModel} from './response.ts'
import {phase} from './signalPlan.ts'
import {telemetry} from './telemetry.ts'
import type {Motorist,Traffic} from './traffic.ts'

// A patrol already in the traffic that sees the player break a rule turns on
// its siren and asks them to pull over. There is no chase: whoever drives on is
// left alone. See docs/traffic.md.
export type Offence='ram'|'red'|'wrong'|'speed'
export type Ending='warned'|'fined'|'fled'|'lost'
type Driver=Pick<Player,'x'|'z'|'yaw'|'speed'|'contacts'|'poseVersion'|'drive'>&{y?:number;ghost?:boolean}
type Event={at:'seen'}|{at:'signal';offence:Offence}|{at:'again'}|{at:'talk';offence:Offence}|{at:'end';ending:Ending;offence:Offence}

// Metres from which a patrol notices, and seconds between two looks for one.
const sight=60,look=.25
// 100 km/h and how long a driver gets away with each thing, seconds.
const fast=27.8,fastFor=1.5,wrongFor=2.5
// Seconds of driving on, or metres, after which the patrol gives up.
const patience=14,gone=130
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
  constructor(traffic:Traffic){this.traffic=traffic}
  // Back to ordinary traffic.
  release(){
    if(this.car)this.car.dash=undefined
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
  private sees(c:Motorist,p:Driver){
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
    const c=this.car!,dash=c.dash,dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz)
    if(moved||!dash||!this.traffic.cars.includes(c))return this.end('lost')
    const still=Math.abs(p.speed)<1
    if(this.talking){
      dash.pace=0
      if(Math.abs(p.speed)>3)return this.end('fled')
      if((this.left-=dt)>0)return
      return this.end(this.stops++?'fined':'warned')
    }
    const ahead=dx*c.u+dz*c.v
    // The lane, not the car: halfway round the car still points the old way.
    if(c.lane.u*Math.sin(p.yaw)-c.lane.v*Math.cos(p.yaw)< -.3&&ahead< -4&&!c.knock)this.traffic.turnBack(c)
    // Close up from behind and stop a car's length short. With the player still
    // behind or coming towards it, slow down and let them pass.
    dash.pace=ahead>0?Math.min(28,Math.max(0,(d-10)*.7)+(still?0:Math.max(0,p.speed)*.8)):still&&d<25?0:5
    if(d>gone)return this.end('fled')
    if(still){
      this.stood+=dt
      if(this.stood>.6&&d<45&&c.speed<1&&(d<18||this.stood>4)){
        this.talking=true;this.left=talk
        dash.siren=false
        return {at:'talk',offence:this.offence!}
      }
      return this.stood>wait?this.end('lost'):undefined
    }
    this.stood=0
    this.driven+=dt
    if(this.driven>patience)return this.end('fled')
    if(!this.reminded&&this.driven>patience/2){this.reminded=true;return {at:'again'}}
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
  return (p:Player,dt:number,enabled:boolean)=>{
    if(!enabled||!box.checked){stop.release();return}
    const e=stop.frame(p,dt)
    if(!e)return
    if(e.at==='seen')telemetry?.used('patrol','near')
    else if(e.at==='signal'){telemetry?.used('patrol-signal',e.offence);ui.toast(order(),5000)}
    else if(e.at==='again')ui.toast(order(),4000)
    else if(e.at==='talk')ui.toast(reason(e.offence),talk*1000)
    else{
      telemetry?.used('patrol-end',e.ending)
      if(e.ending==='warned')ui.toast(tr('Цього разу попередження. Гарної дороги!'),3500)
      else if(e.ending==='fined')ui.toast(tr('Цього разу штраф. Їдьте обережніше'),3500)
      else if(e.ending==='fled')ui.toast(tr('Патруль не став вас наздоганяти'),3000)
    }
  }
}

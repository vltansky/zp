import type {ShoulderGrip} from './shoulderGrip.ts'
import {Axles} from './axles.ts'
import {clamp} from './planar.ts'
import {winter} from './season.ts'
import {EngineDamage} from './engineDamage.ts'
import type {Bulk} from './bulk.ts'
import {NitroTank,burnTop,speedCap,thrust} from './nitro.ts'
import {tuneOf} from './carTune.ts'

// Pressed snow holds a little over half of what dry asphalt does. Real ice is
// far worse, and nobody would enjoy it on a keyboard.
const slick=winter?.58:.78
// Cornering load a full free-drive steering input asks for, relative to tyre
// capacity. The part above 1 is the slip angle the front tyres need to work.
// Much more and they pass their peak, much less and the car turns lazily.
const hold=1.15
// Body slip where the rear tyres pass their peak (see Axles). Below it they
// roll cleanly, so no squeal, smoke or rubber.
const slipPeak=.09
export const pitchPerAcceleration=.0027
const shiftAt=[0,9,17,26,38,Infinity]
// The player starts in the ЗАЗ-1102 Таврія, third in garage order.
export const defaultModel=2

export class Handling{
  // Free driving and racing use the quicker tune. Passenger and delivery
  // missions retain their original throttle and steering calibration.
  sport=false
  // The road tune of free driving, on top of sport: tyres share their grip
  // between gas and cornering, so bends cost speed. Races, taxi and the other
  // tasks keep the tune their goals were set with.
  natural=false
  // A timed route in free driving: its record was set with the older car.
  timed=false
  // A drift contest in free driving: with the road tune the car never holds a slide.
  contest=false
  private tail=0
  // Share of the tyres' grip the current bend takes, 0 to 1.
  private load=0
  private sway=0
  speed=0;model=defaultModel;steer=0;side=0
  grade=0
  get acceleration(){return this.dive/this.pitching}
  private get pitching(){return pitchPerAcceleration*(this.road?1.4:1)}
  get compression(){return this.sport?Math.max(0,this.dive)*.48:0}
  // Set while the player drives a minibus, a bus or a trolleybus.
  get bulk():Bulk|undefined{return undefined}
  get wheelbase(){return this.bulk?.wheelbase??this.tune.wheelbase}
  get tune(){return tuneOf(this.model)}
  private get road(){return this.sport&&this.natural&&!this.timed&&!this.contest&&!this.bulk?this.tune.road:undefined}
  private axles=new Axles()
  downshift=false
  gear=1
  shiftTime=0
  shiftDelay=0
  private shiftDirection=0
  slip=0
  braking=false
  handbrake=false
  skid=0
  dive=0
  lean=0
  tank=new NitroTank()
  readonly engineDamage=new EngineDamage()
  private kickTime=0
  private lastGas=0
  private steerRate=0
  private steeringHold=0
  private slideDirection=0
  private slideTime=0
  get driftingFor(){return this.slideTime}
  // Counts completed slides across physics substeps for the race HUD.
  driftExits=0
  protected resetHandling(){
    this.kickTime=this.lastGas=this.tail=this.load=this.sway=0
    this.grade=0
    this.steeringHold=0
    this.cancelSlide()
    this.downshift=false
    this.gear=1
    this.shiftTime=this.shiftDelay=this.shiftDirection=this.slip=this.skid=this.dive=this.lean=this.steerRate=0
    this.braking=this.handbrake=false
    this.tank.reset()
    this.engineDamage.reset()
  }
  protected cancelSlide(){
    this.axles.yaw=0
    this.slideTime=this.slideDirection=0
  }
  // Different downshift and upshift thresholds prevent hunting at cruise.
  protected selectGear(speed:number){
    if(speed<2){this.gear=1;this.shiftTime=0}
    if(!this.shiftTime)this.downshift=false
    if(!this.shiftTime&&this.speed>0){
      if(speed>shiftAt[this.gear]+(this.kickTime>0?2:0)){this.gear++;this.shiftTime=.13}
      else if(speed<shiftAt[this.gear-1]-2){this.gear--;this.shiftTime=this.sport?.11:.09;this.downshift=true}
    }
  }
  // Return the small automatic countersteer used when catching a slide.
  private rearGrip(dt:number,speed:number,f:number,s:number,paved:boolean,grip:number,tail=0){
    const brake=this.handbrake,burn=this.tank.active
    // Only the handbrake breaks the rear away; throttle and steering stay
    // within grip. A handbrake tap sets a slide. Feed in throttle and keep turning
    // to hold it. Lift, unwind or countersteer to bring the rear back.
    const lateral=Math.atan2(this.side,Math.max(4,speed))
    // At speed the body swings out just after a short tap, so accept the
    // slide while the rear is still loose. Only the handbrake loosens it.
    const loose=brake||!this.slideDirection&&this.slip>.3
    if(loose&&paved&&this.speed>8&&Math.abs(s)>.3&&s*lateral<-.04){
      this.slideDirection=Math.sign(s)
      if(brake)this.slideTime=0
    }
    const holding=this.slideDirection*s>.16&&f>.2&&this.speed>7&&paved&&!burn
    if(!brake&&!holding)this.slideDirection=0
    const counter=s*lateral>.015
    const road=this.road,rear=!!road&&this.tune.drive==='rear'
    const sustain=this.sport?(rear?.3:road?.26:.14)+.42*f:.65+.15*f
    const drift=brake?clamp((speed-2)/4,0,1):holding?sustain:tail
    const recovery=counter?(this.sport?16:10):6
    // Quicker breakaway on paved turns only. Keep straight stops, the
    // sustained slide target and the recovery rate unchanged.
    const bite=this.sport&&paved&&this.speed>8?clamp((Math.abs(s)-.3)/.5,0,1):0
    const rate=brake?12+7*bite*clamp((speed-7)/9,0,1):recovery
    this.slip+=(drift-this.slip)*(1-Math.exp(-dt*rate*grip))
    if(!paved||this.speed<7||burn||this.braking)this.slideTime=0
    else if(holding&&!brake&&Math.abs(lateral)>.12)this.slideTime+=dt
    else if(!brake&&!holding&&Math.abs(lateral)<.05){
      if(this.slideTime>=.32)this.driftExits++
      this.slideTime=0
    }
    return this.speed>0&&!brake&&!holding&&s*lateral>=0?lateral*this.slip*.34:0
  }
  protected driveStep(dt:number,f:number,s:number,brake:boolean,wet:boolean,paved:boolean,grade:number,boost=false,shoulder?:ShoulderGrip){
    this.engineDamage.step(this.model,dt)
    this.grade=grade
    const car=this.tune,bulk=this.bulk,wheelbase=this.wheelbase,speed=Math.abs(this.speed),stopping=f*this.speed<0
    const weather=wet?slick:1
    const grip=weather*(shoulder ? .73+.27*shoulder.firm : paved?1:.73)
    const powerGrip=shoulder?weather*(.73+.27*(car.drive==='all'?(shoulder.rear+shoulder.front)/2:shoulder[car.drive])):grip
    // Rough ground settles near 60 km/h, about half the paved top speed.
    const road=this.road,firm=road&&.3+speed**2*.0012
    const drag=firm!==undefined&&(paved||shoulder)?shoulder?firm+(1.4+speed**2*.012-firm)*(1-shoulder.firm):firm:shoulder?1.4-.78*shoulder.firm+speed**2*(.012-.0084*shoulder.firm):
      (paved?.62:1.4)+speed**2*(paved?.0036:.012)
    this.shiftDelay=Math.max(0,this.shiftDelay-dt)
    this.shiftTime=Math.max(0,this.shiftTime-dt)
    // Only holding the opposite pedal requests a gear change. Resuming
    // the previous direction after a stop must respond on the next tick.
    if(f*this.shiftDirection<=0)this.shiftDelay=0
    // A fresh squeeze near the bottom of a gear pulls out of a corner.
    // Hold the lower gear briefly, with room below redline.
    this.kickTime=Math.max(0,this.kickTime-dt)
    this.selectGear(speed)
    if(this.sport&&paved&&!brake&&!this.shiftTime&&!this.kickTime&&this.gear>1&&
      this.speed>0&&f>.8&&this.lastGas<.45&&speed<shiftAt[this.gear-1]-.5){
      this.gear--;this.downshift=true;this.shiftTime=.11;this.kickTime=.65
    }
    this.lastGas=f
    this.braking=brake||stopping
    this.handbrake=brake
    // Nitro burns only while rolling or pulling forward, never on a pedal.
    const burn=this.tank.step(dt,boost,!this.braking&&f>=0&&this.speed>-.5&&(f>0||this.speed>2))
    const prior=this.speed
    const pace=clamp((speed-10)/17,0,1)
    // A light trigger pull trims speed. Keep the familiar low-speed stop
    // and full pressure on digital brakes.
    const pressure=1-pace*(1-Math.abs(f))*.78
    if(this.braking){
      this.speed-=Math.sign(this.speed)*Math.min(speed,dt*((brake?5.5:(road?road.stop*(paved?1:.72):13)*pressure)*(bulk?.stop??1)*grip+drag))
      if(!this.speed&&stopping){
        this.shiftDirection=Math.sign(f)
        this.shiftDelay=.18
      }
    }else if(!this.shiftDelay){
      // Stronger midrange between shifts. Preserve manoeuvring torque,
      // loose-ground top speed and the same speed ceiling for each car.
      const pull=paved?clamp((speed-9)/7,0,1)*clamp((36-speed)/10,0,1):0
      const race=this.sport&&paved
      const extra=race?Math.max(0,f)*(2.5+1.6*pace):0
      // Full torque off the line, then constant power like a real gearbox.
      const torque=f<0?4:road?Math.min(road.launch+(paved?0:3.6*clamp(1-speed/9,0,1)),road.power/Math.max(speed,1))*(this.kickTime>0?1.12:1)*(1-.45*this.load**2)*
        this.engineDamage.power(speed)*(this.shiftTime?.45:1):(7.6-.083*speed+1.85*pull+extra+(this.kickTime>0?1.7:0))*(bulk?.pull??car.power)*this.engineDamage.power(speed)*(this.shiftTime?(race?.55:.28):1)
      this.speed+=dt*(f*torque*Math.sqrt(powerGrip)+thrust(burn,this.speed,grip,road&&road.launch*.9,road&&burnTop(road.top))-clamp(grade,-.3,.3)*8)
      // A slope can slow a coasting car to rest, but only the driver can
      // start it again. Weak uphill thumb input must never engage reverse.
      if(this.speed*(prior||f||Number(burn))<=0)this.speed=0
      this.speed-=Math.sign(this.speed)*Math.min(Math.abs(this.speed),dt*drag)
    }
    this.speed=clamp(this.speed,-9,speedCap(burn,prior,dt,road&&paved?road.top:this.sport&&paved?42:undefined,road&&burnTop(road.top)))
    // Preserve the different transit limits and bleed off the bonus on release.
    if(bulk)this.speed=Math.min(this.speed,Math.max(bulk.top*(burn?1.3:1),prior-dt*4))
    // Gas at the limit of a long bend: a rear-driven car swings its tail a
    // little. A short press or a slow corner never does.
    const rear=road&&paved&&car.drive!=='front'?(car.drive==='all'?.4:1)*clamp((f-.55)/.35,0,1)*clamp((speed-11)/5,0,1)*
      clamp((this.load-.6)/.35,0,1)*clamp((Math.abs(this.steeringHold)-.9)/.1,0,1)*
      clamp(1.5-Math.abs(Math.atan2(this.side,speed))/.1,0,1):0
    this.tail+=(rear-this.tail)*(1-Math.exp(-dt*(rear>this.tail?1.5:f<.3?16:9)))
    const correction=this.rearGrip(dt,speed,f,s,paved,grip,road?this.tail*.07:0)
    // At speed, a quick digital tap is a lane adjustment. A sustained
    // press still gets full lock. Never delay a correction during a slide.
    if(this.steeringHold*s<=0)this.steeringHold=0
    this.steeringHold=clamp(this.steeringHold+s*dt/.18,-1,1)
    const tap=brake||this.slip>.2?1:1-.34*pace*Math.abs(s)*(1-Math.abs(this.steeringHold))
    // Front tyres share their grip between steering and pedal forces.
    const pedal=stopping?pressure:Math.max(0,f)
    // A front-driven car on gas asks the same tyres for both, so it runs wide.
    const push=road&&car.drive==='front'?pedal*clamp((speed-8)/8,0,1)*(1-clamp(this.slip/.3,0,1)):0
    const capacity=road?(road.grip*(1-.17*push)-(burn?1.2:0))*grip:(20-(this.sport?1:4)*pedal**2-(burn?2:0))*grip
    // Full input lands at the edge of grip. A slide needs the whole lock
    // to catch it, so the limit fades out with rear grip.
    const reach=.57*(bulk?.lock??car.steering)/(1+.009*speed**2/grip)
    const rail=this.sport&&speed>1?Math.min(reach,Math.atan(wheelbase*hold*capacity/speed**2)):reach
    const lock=brake?reach:rail+(reach-rail)*clamp(this.slip/.3,0,1)
    const target=clamp(s*lock*tap+correction,-.62,.62)
    // Unwind faster through centre, then resume the normal turn-in spring.
    // Bound inherited velocity so a small opposite thumb input cannot overshoot.
    const k=this.sport?(!s?52:s*this.steer<0?(road&&this.slip<.2?34:48):30-9*pace):(!s?40:s*this.steer<0?30:19)
    const delta=this.steer-target,limit=k*Math.abs(delta)
    const rate=clamp(this.steerRate,-limit,limit),v=rate+k*delta,decay=Math.exp(-k*dt)
    this.steer=target+(delta+v*dt)*decay
    this.steerRate=(rate-k*v*dt)*decay
    // Coasting or trailing a little brake into a bend loads the front.
    // Past the grip limit, scrub speed and push wide progressively.
    const demand=clamp(this.speed*Math.tan(this.steer)/wheelbase,-1.2,1.2)
    const loadRatio=Math.abs(demand)*speed/capacity
    const excess=Math.max(0,loadRatio-(this.sport?hold:.85))*pace*(1-this.slip)
    const scrub=clamp(excess,0,1)
    let yawRate=demand*(1+.85*this.slip)/(1+excess*.76)
    // Fade in above parking speed. Only the free drive / race path
    // integrates tyre forces, so mission steering and reverse stay intact.
    const blend=this.sport?clamp((this.speed-13)/4,0,1):0
    let lateralForce=0
    if(blend){
      // Split the mean grip equally in opposite directions so a front
      // tyre crossing the verge changes turn-in before the rear follows.
      const bias=shoulder?(shoulder.front-shoulder.rear)*.135*weather:0
      const axle=this.axles.step(dt,this.speed,this.side,this.steer,wheelbase,grip,
        this.acceleration,pedal,this.slip,yawRate,bias,brake?this.slip:0,road?road.grip*1.05:21)
      yawRate+=(axle.yaw-yawRate)*blend
      lateralForce=axle.force
    }else this.axles.yaw=yawRate
    // Uneven service braking pulls toward the firmer side. Cap the assist
    // at 3.7 degrees per second and leave handbrake slides under driver control.
    if(shoulder&&stopping&&!brake)yawRate+=.064*shoulder.split*pressure*weather
    const used=clamp(Math.abs(yawRate)*speed/capacity,0,1)
    this.load+=(used-this.load)*(1-Math.exp(-dt*9))
    const loss=(road?road.scrub*used**2*grip*(1-(this.slideDirection?.75:.4)*this.slip):0)+2.8*scrub**2+Math.min(3,Math.abs(this.side)*.36)*this.slip
    this.speed-=Math.sign(this.speed)*Math.min(Math.abs(this.speed),dt*loss)

    const follow=1-Math.exp(-dt*9)
    this.dive+=(clamp((this.speed-prior)/dt*this.pitching,-.038,.024)-this.dive)*follow
    // Softer springs in free driving: the body leans further, arrives late and
    // settles once. It shows the load without touching the grip.
    if(road){
      const lean=clamp(yawRate*this.speed*.0042*road.soft,-.075,.075)
      this.sway+=dt*(90*(lean-this.lean)-11*this.sway)
      this.lean+=dt*this.sway
    }else this.lean+=(clamp(yawRate*this.speed*.003,-.048,.048)-this.lean)*follow
    const rubber=brake?1:stopping?.84*pressure:0
    const slipAngle=Math.atan2(Math.abs(this.side),Math.max(1,speed))
    const slideNoise=clamp((slipAngle-(road?.135:slipPeak))/.12,0,1)
    this.skid=paved?clamp((speed-1)/7,0,1)*Math.max(rubber,slideNoise,clamp(scrub-.05,0,1)*.8):0
    return {turn:yawRate*dt,grip,blend,lateralForce,carry:this.slip}
  }
}

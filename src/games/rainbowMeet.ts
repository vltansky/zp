import type {Player} from '../motion.ts'
import type {Point} from '../types.ts'

// The night car meet on the upper square of the Rainbow cascade. There are no
// cones and no clock: cars stand in a ring with their lights on, people watch,
// and whoever is in the middle circles sideways until the crowd has had enough.

// Axes of the square: `a` runs from the boulevard down to the arch, `b` across.
const centre:Point=[565,1545],u:Point=[-.61,.792],v:Point=[.792,.61]
const at=(a:number,b:number):Point=>[centre[0]+u[0]*a+v[0]*b,centre[1]+u[1]*a+v[1]*b]
const ringCentre=-15,ring=27
export const middle=at(ringCentre,0)
const around=(degrees:number,r:number)=>at(ringCentre+Math.cos(degrees*Math.PI/180)*r,Math.sin(degrees*Math.PI/180)*r)
const inward=([x,z]:Point)=>Math.atan2(middle[0]-x,z-middle[1])

const gate=at(ringCentre-21,0)
export const startPose={x:gate[0],z:gate[1],yaw:Math.atan2(u[0],-u[1])}

// Nose to the middle. The side towards the other circling car stays open.
export const parked=[
  [56,.3,.53],[84,0,.62],[112,.95,.01],[142,.3,.2],[-58,0,.35],[-88,.12,.05],[-120,.3,.8]
].map(([degrees,shape,paint],i)=>{
  const p=around(degrees,ring)
  return {x:p[0],z:p[1],yaw:inward(p),shape,paint,seed:4101+i*3}
})
// Onlookers stand in the gaps, behind the bumpers.
export const onlookers=[40,67,70,73,95,98,101,124,127,130,153,157,-42,-70,-73,-76,-101,-104,-107,-133,-137].map((degrees,i)=>{
  const p=around(degrees,ring+.4+i%3*.6)
  return {x:p[0],z:p[1],yaw:inward(p)}
})
// The other driver keeps to the far half of the square.
export const other={centre:at(33,0),radius:7.5,pace:8.6,angle:.62}

const turn=Math.PI*2
// Seconds the wheels may bite between two slides of one run: a tap of the
// handbrake or a change of direction does not break it, a straight does.
const bridge=1.2
// Long enough to turn round on the boulevard and come back. During the warm-up
// the car then goes back to the start, later the run ends.
const away=10
// Same circle over and over: every further lap moves the crowd less.
const boredom=.3
// The crowd waits for the first whole lap this long, and until then neither
// time nor a bump costs anything. On the first evening 26 of 31 failed runs
// ended within 30 s: players had not yet found the slide.
export const warmUp=60
// The circle widens with speed until it meets the parked cars. Short presses
// of the handbrake above `fast` keep it tight; below `slow` they stop the car.
const fast=11,slow=9.5
// Nose against a parked car or a bank, the gas pedal held: after this long the
// car goes back to the start. Players sat there until the crowd had left.
const pinned=2
const inSquare=(x:number,z:number)=>{
  const dx=x-centre[0],dz=z-centre[1]
  return Math.abs(dx*u[0]+dz*u[1])<58&&Math.abs(dx*v[0]+dz*v[1])<49
}

// The last three put every car back at the start.
export type MeetEvent='lap'|'turned'|'hit'|'full'|'stuck'|'astray'|'out'
export class Meet{
  elapsed=0
  // Seconds since the crowd began to judge: after the first lap or the warm-up.
  show=0
  started=false
  // 0..1. The run ends when everybody has lost interest.
  mood=.35
  streak=0
  longest=0
  hits=0
  peaked=false
  over?:'bored'|'left'|'out'
  private same=0
  private way=0
  private back=0
  private gap=Infinity
  private outside=0
  private yaw?:number
  private quick=false
  private bumped=false
  private still=0
  private contacts=0
  private calm=0
  get sliding(){return this.gap===0}
  get warming(){return !this.show}
  // What to do right now. Drives the line in the HUD.
  get cue():'back'|'brake'|undefined{return this.outside?'back':this.quick?'brake':undefined}
  get laps(){return this.streak/turn}
  get best(){return this.longest/turn}
  get met():[boolean,boolean,boolean]{return [this.best>=3,this.peaked,this.started&&!this.hits]}
  // The next frame starts from a new pose, so its turn must not count as a spin.
  private again(event:'stuck'|'astray'|'out'):MeetEvent{
    this.still=this.outside=this.streak=this.same=this.way=this.back=0
    this.gap=Infinity;this.bumped=false;this.yaw=undefined
    return event
  }
  frame(dt:number,p:Pick<Player,'x'|'z'|'yaw'|'speed'|'side'|'driftingFor'|'contacts'|'drive'>,scared=false):MeetEvent|undefined{
    if(this.over)return
    if(this.yaw===undefined){this.yaw=p.yaw;this.contacts=p.contacts}
    const spun=Math.atan2(Math.sin(p.yaw-this.yaw),Math.cos(p.yaw-this.yaw))
    this.yaw=p.yaw
    // Metal that keeps scraping is one hit, not sixty a second.
    const touched=scared||p.contacts!==this.contacts,hit=touched&&!this.calm
    this.calm=touched?1:Math.max(0,this.calm-dt)
    this.contacts=p.contacts
    const rolling=Math.hypot(p.speed,p.side)
    this.bumped=touched||this.bumped&&rolling<3
    this.still=this.bumped&&rolling<1?this.still+dt:0
    if(!p.drive){
      if(!this.warming){this.over='out';return}
      // The warm-up runs from here, or someone who never drove off could step
      // out for ever and always land behind the wheel.
      this.started=true
      return this.again('out')
    }
    this.started||=Math.abs(p.speed)>.5
    if(!this.started)return
    this.elapsed+=dt
    if(this.still>pinned)return this.again('stuck')
    this.outside=inSquare(p.x,p.z)?0:this.outside+dt
    if(this.outside>away){
      if(this.warming)return this.again('astray')
      this.over='left';return
    }
    this.quick=p.speed>(this.quick?slow:fast)
    let event:MeetEvent|undefined
    const pace=Math.hypot(p.speed,p.side),slide=p.driftingFor>.05&&pace>3
    this.gap=slide?0:this.gap+dt
    if(this.gap>bridge)this.streak=this.same=this.way=this.back=0
    else{
      const before=Math.floor(this.laps)
      this.streak+=Math.abs(spun)
      this.longest=Math.max(this.longest,this.streak)
      if(Math.floor(this.laps)>before)event='lap'
      // A wobble is not a change of direction. Half a radian the other way is.
      if(!this.way)this.way=Math.sign(spun)
      if(Math.sign(spun)===this.way){this.same+=Math.abs(spun);this.back=0}
      else if(spun){
        this.back+=Math.abs(spun)
        if(this.back>.6){
          if(this.same>turn/2)event='turned'
          this.way=-this.way;this.same=this.back;this.back=0
        }
      }
    }
    if(slide){
      const angle=Math.atan2(Math.abs(p.side),Math.max(.1,Math.abs(p.speed)))
      const quality=Math.min(1,angle/.4)*Math.min(1,pace/9)
      this.mood+=dt*.16*quality/(1+boredom*this.same/turn*2)
    }
    if(event==='turned')this.mood+=.08
    if(this.show||this.best>=1||this.elapsed>=warmUp)this.show+=dt
    // Nobody stays all night, so even a perfect run comes to an end.
    if(this.show)this.mood-=dt*(.02+this.show*.0003)
    if(hit){
      this.hits++;if(this.show)this.mood-=.12
      this.streak=this.same=this.way=this.back=0;this.gap=Infinity
      event='hit'
    }
    this.mood=Math.max(0,Math.min(1,this.mood))
    if(this.mood===1&&!this.peaked){this.peaked=true;event='full'}
    if(!this.mood)this.over='bored'
    return event
  }
}

export const recordKey='zp-rainbow-meet'

import {clamp} from './geography.ts'
import {playerFleet,tracks} from './vehiclePose.ts'
import {asphaltRepairs} from './roadFinish.ts'
import {avenueWear,bowls,depression} from './yardWear.ts'
import type {Road} from './types.ts'

// The side streets use the same deterministic repair outlines as the
// asphalt texture. Only a transverse trench spans both wheel paths.
type Cuts=NonNullable<ReturnType<typeof avenueWear>>['cuts']
const repairs=new WeakMap<Road,Cuts>()
function localCuts(road:Road){
  const known=repairs.get(road)
  if(known)return known
  const cuts:Cuts=[]
  asphaltRepairs(road,({kind,x,z,angle,length,width,seed})=>{
    if(kind==='cut')cuts.push({x,z,u:Math.cos(angle),v:Math.sin(angle),length,width,depth:.007+.012*seed/4294967296})
  })
  repairs.set(road,cuts)
  return cuts
}
function settlement(cuts:Cuts,x:number,z:number){
  for(const m of cuts){
    const dx=x-m.x,dz=z-m.z
    const t=Math.abs(dx*m.u+dz*m.v)*2/m.length
    if(t>=1)continue
    const edge=m.width/2-Math.abs(dz*m.u-dx*m.v)
    if(edge>0)return m.depth*(1-t**4)*Math.min(1,edge/.25)
  }
  return 0
}

// Four quarter cars in SI units, measured from static equilibrium.
// A 270 kg sprung corner rests on a 34 kg wheel. The tyre cannot pull
// down harder than its static load when the ground drops away.
class Corner{
  wheel=0
  body=0
  private wheelSpeed=0
  private bodySpeed=0
  private peak=0
  private softened=false
  step(depth:number,h:number,speed:number,filled:boolean){
    // The tyre meets the far edge at an angle set by its actual drop
    // relative to a 30 cm rolling radius. A wheel that skimmed the hole
    // barely catches the lip. Rubber absorbs most of the normal impulse.
    if(depth>this.peak)this.softened=filled
    this.peak=Math.max(this.peak,depth)
    const impact=depth<=.001?this.peak:0
    if(depth<=.001)this.peak=0
    if(impact>.003&&this.wheel<0){
      const normal=Math.sqrt(Math.min(1,-2*this.wheel/.30))
      // Split the impact momentum between the wheel and the sprung mass.
      const impulse=34*Math.min(3,.36*speed*normal)
      this.wheelSpeed+=.6*impulse/34
      this.bodySpeed+=.4*impulse/270
    }
    const travel=this.wheel-this.body
    const spring=22500*travel+2100*(this.wheelSpeed-this.bodySpeed)
    const tyre=Math.max(-304*9.81,(-depth-this.wheel)*195000-520*this.wheelSpeed)
    this.wheelSpeed+=(tyre-spring)*h/34
    this.bodySpeed+=spring*h/270
    this.wheel+=this.wheelSpeed*h
    this.body+=this.bodySpeed*h
    return impact>.003?(this.softened?.55:1)*Math.sqrt(impact/.04):0
  }
}

export class Suspension{
  private corners=[new Corner(),new Corner(),new Corner(),new Corner()]
  private model=-1
  private rest=0
  impact=0
  height=0
  pitch=0
  roll=0
  reset(){
    this.corners=[new Corner(),new Corner(),new Corner(),new Corner()]
    this.impact=this.height=this.pitch=this.roll=this.rest=0
  }
  // Local +Z points towards the boot. Cancel the body's displacement
  // at each hub before applying the independently integrated wheel travel.
  hub(x:number,z:number){
    const c=this.corners[(z<0?0:2)+(x<0?0:1)]
    return clamp(c.wheel-this.height+this.pitch*z-this.roll*x,-.095,.075)
  }
  update(road:Road|undefined,model:number,dt:number,x:number,z:number,dx:number,dz:number,yaw:number,turn:number){
    if(dt<=0)return 0
    if(this.model!==model){
      this.reset()
      this.model=model
    }
    const avenue=road&&avenueWear(road),cuts=avenue?.cuts??(road?.p&&localCuts(road))
    const holes=avenue?.holes??(road?.type==='service'&&road.w<5.4?bowls(road):undefined)
    const distance=Math.hypot(dx,dz),reach=3+distance
    if(!this.rest&&!cuts?.some(m=>Math.hypot(m.x-x,m.z-z)<reach+m.width/2)
      &&!holes?.some(m=>Math.abs(m.x-x)<reach&&Math.abs(m.z-z)<reach))return 0
    const [front,rear,half]=tracks[playerFleet[model]]
    // Sample at most 6 cm apart, including in reverse and during frame
    // drops. Keep the tyre integration faster than its natural frequency.
    const duration=Math.min(dt,.25)
    const steps=Math.max(1,Math.ceil(duration*300),Math.ceil((distance+2*Math.abs(turn))/.06))
    const h=duration/steps,speed=distance/dt
    let hits=0,loaded=false
    this.impact=0
    for(let i=1;i<=steps;i++){
      const t=i/steps,a=yaw+(t-1)*turn,u=Math.sin(a),v=-Math.cos(a)
      const cx=x+dx*t,cz=z+dz*t
      for(let j=0;j<4;j++){
        const axle=j<2?front:-rear,side=j%2?half:-half
        const wx=cx+axle*u-side*v,wz=cz+axle*v+side*u
        const seam=cuts?settlement(cuts,wx,wz):0
        const depth=seam||(holes?depression(holes,wx,wz):0)
        if(depth)loaded=true
        const strike=this.corners[j].step(depth,h,speed,seam>0)
        if(strike){
          // Preserve the deepest strike across physics substeps. A filled
          // seam gives a softer thud than an open lip of equal depth.
          this.impact=Math.max(this.impact,strike)
          hits++
        }
      }
    }
    this.rest=loaded?2:Math.max(0,this.rest-duration)
    const [fl,fr,rl,rr]=this.corners
    const nose=(fl.body+fr.body)/2,tail=(rl.body+rr.body)/2
    this.height=(nose*rear+tail*front)/(front+rear)
    this.pitch=(nose-tail)/(front+rear)
    this.roll=(fr.body-fl.body+rr.body-rl.body)/(4*half)
    if(!this.rest&&!loaded&&(this.height||this.pitch||this.roll))this.reset()
    return hits
  }
}

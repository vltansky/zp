import {clamp} from './planar.ts'

// Normalised lateral force. Smooth peak followed by a gradual fall to
// sliding friction, with no discontinuity when a tyre grips again.
function tyre(angle:number,peak:number){
  const x=Math.abs(angle)/peak
  return Math.sign(angle)*(x<1?x*(2-x):.76+.24/(1+(x-1)**2))
}

export class Axles{
  yaw=0
  step(dt:number,speed:number,side:number,steer:number,base:number,grip:number,
    acceleration:number,pedal:number,slide:number,target:number,gripBias=0,locked=0,hold=21){
    const front=.45*base,rear=.55*base
    const transfer=clamp(acceleration*.005,-.09,.07)
    const lateral=Math.atan2(side,speed)
    const catchAngle=clamp(lateral*.45,-.09,.09)
    const frontSlip=steer+catchAngle-Math.atan2(side+front*this.yaw,speed)
    const rearSlip=-Math.atan2(side-rear*this.yaw,speed)
    const capacity=hold*grip
    const a=(capacity+hold*gripBias)*(.55-transfer)*tyre(frontSlip,.105)*(1-.16*pedal**2)
    // Extra rotation for a loaded corner, only once the handbrake has set a
    // slide. Ungated it breaks the rear away in every ordinary bend.
    const corner=clamp(slide/.3,0,1)*clamp((Math.abs(steer)*speed*speed/base/capacity-.55)*1.35,0,1)
    const rolling=tyre(rearSlip,.085)*(1-.55*slide)*(1-.32*corner)
    // A locked wheel only drags against its own travel, so sideways hold is
    // the sine of the slip angle: almost none until the tail is already out.
    const b=(capacity-hold*gripBias)*(.45+transfer)*(rolling+(.76*Math.sin(rearSlip)-rolling)*locked)
    // Torque per unit mass divided by squared radius of gyration.
    // Assist tracks the driver's intended arc and damps excess rotation.
    const torque=(front*a-rear*b)/(.26*base**2)
    const excess=lateral-clamp(lateral,-.2,.2)
    const catchRate=(lateral+2*excess)*(1.6+speed*.025)*(1-.3*slide)
    const assisted=target*(1+corner*(.54+.07*pedal+.76*(1-grip))-.56*slide*(1-locked))+catchRate
    // The assist lets go while the handbrake is on and returns with the grip.
    const gain=16*(1-.8*locked),spin=1.75+.65*locked
    this.yaw=clamp(this.yaw+dt*(torque+gain*(assisted-this.yaw)),-spin,spin)
    return {yaw:this.yaw,force:a+b}
  }
}

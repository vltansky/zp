// Only the local driver owns engine wear. Passengers follow the supplied pose,
// and switching cars must not carry the previous car's damage across.
export class EngineDamage{
  private model=-1
  private hold=0
  private damage=0
  get level(){return this.damage}
  reset(){
    this.damage=this.hold=0
  }
  strike(model:number,forwardLoss:number){
    if(forwardLoss<=8)return
    if(model!==this.model)this.reset()
    this.model=model
    this.damage=Math.min(1,this.damage+(forwardLoss-8)/24)
    this.hold=2
  }
  // Two seconds of full effect after a hard hit. Spend only the remainder
  // of a tick crossing that boundary on the ten-second recovery.
  step(model:number,dt:number){
    if(!this.damage)return
    if(model!==this.model){this.reset();return}
    const elapsed=Math.max(0,dt-this.hold)
    this.hold=Math.max(0,this.hold-dt)
    this.damage=Math.max(0,this.damage-elapsed/10)
  }
  // Retain hill starts and parking manoeuvres even at maximum damage.
  power(speed:number){
    return 1-.30*this.damage*Math.min(1,Math.max(0,(speed-3)/5))
  }
}

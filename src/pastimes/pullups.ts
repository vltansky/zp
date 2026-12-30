import {clamp} from '../geography.ts'

// Hanging from the bar. Holding the key pulls the body up, letting go lowers
// it. The strength is estimated so that a steady rhythm gives about a dozen.
export class PullUps{
  height=0
  strength=1
  count=0
  pulling=false
  private low=true
  get done(){return this.strength<=0}
  step(dt:number){
    const before=this.count
    if(this.pulling){
      // The last ones go slowly.
      this.height=clamp(this.height+dt*(.75+1.1*this.strength),0,1)
      // Staying at the top costs as much as getting there.
      this.strength-=dt*(.075+.05*this.height)
    }else{
      this.height=clamp(this.height-dt*2.1,0,1)
      // Straight arms rest a little, but the grip itself gives out in time.
      this.strength+=this.height?-dt*.03:this.low&&this.count<30?dt*.012*(1-this.count/14):0
    }
    this.strength=clamp(this.strength,0,1)
    if(this.height<.08)this.low=true
    if(this.low&&this.height>=.96){this.low=false;this.count++}
    return this.count>before
  }
}

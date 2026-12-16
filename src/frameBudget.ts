// Keep the selected preset as the ceiling. Ignore isolated stalls and require
// longer sustained headroom before paying to reallocate the render targets.
export class FrameBudget{
  private slow=0
  private fast=0
  private step=0
  get scale(){return [1,.87,.75,.75][this.step]}
  get reduced(){return this.step===3}
  reset(){
    this.step=0
    this.slow=this.fast=0
  }
  sample(seconds:number){
    if(seconds<=0||seconds>.25){this.slow=this.fast=0;return false}
    this.slow=seconds>.027?this.slow+seconds:Math.max(0,this.slow-seconds*2)
    this.fast=seconds<.020?this.fast+seconds:Math.max(0,this.fast-seconds*4)
    const next=this.slow>=2?Math.min(3,this.step+1):this.fast>=9?Math.max(0,this.step-1):this.step
    if(next===this.step)return false
    this.step=next
    this.slow=this.fast=0
    return true
  }
}

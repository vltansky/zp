// Keep the selected preset and device limits as ceilings. Cut shadow and
// probe cost early, keeping the same shader variants as resolution falls.
// The first step only reduces shadows, reflections and light effects.
const scales=[1,1,.92,.82,.70,.60] as const
const recoverySeconds=2

export class FrameBudget{
  private step=0
  private frames=0
  private elapsed=0
  private misses=0
  private peak=0
  private fast=0
  private resumed=false
  private trial=0
  private recovery=recoverySeconds
  startReduced(){
    this.reset()
    this.step=scales.length-1
  }
  get scale(){return scales[this.step]}
  get reduced(){return this.step>0}

  private clearWindow(){
    this.frames=this.elapsed=this.peak=this.misses=0
  }
  pause(){
    this.clearWindow()
    this.fast=0
    this.resumed=true
  }
  reset(){
    this.step=this.trial=0
    this.recovery=recoverySeconds
    this.pause()
  }
  sample(seconds:number,active=true){
    if(!active){this.pause();return false}
    // A resumed tab can report the entire hidden interval as one frame.
    if(this.resumed){this.resumed=false;return false}
    if(!Number.isFinite(seconds)||seconds<=0)return false

    // Ignore the worst frame in each half-second window. Capping each
    // contribution guarantees at least four samples even at very low FPS.
    const dt=Math.min(.14,seconds)
    this.elapsed+=dt
    this.peak=Math.max(this.peak,dt)
    if(dt>.029)this.misses++
    this.frames++
    if(this.elapsed<.5)return false
    const mean=(this.elapsed-this.peak)/(this.frames-1),span=this.elapsed
    const uneven=this.misses*3>=this.frames
    this.clearWindow()

    // Hold full resolution at 30 Hz. Reserve the last two steps for
    // sustained frame times over 45 ms, even after effects were reduced.
    const limit=this.step===0 ? (uneven ? .023 : .029) : (this.step<3 ? .036 : .045)
    // Reclaim pixels before restoring expensive effects. Mixed 60/30
    // cadence must not immediately undo the first reduction.
    const ready=this.step===1 ? !uneven&&mean<.024 : mean<.034
    this.fast=ready?this.fast+span:0
    if(mean>limit&&this.step<scales.length-1){
      this.fast=0
      this.step++
      if(this.trial>0)this.recovery=20
      this.trial=0
      return true
    }
    this.trial=Math.max(0,this.trial-span)
    if(!this.step||this.fast<this.recovery)return false
    // Back off when a promotion immediately misses budget. Repeated
    // reallocations of the same render targets would stall the drive.
    this.step--
    this.fast=0
    this.trial=3
    this.recovery=recoverySeconds
    return true
  }
}

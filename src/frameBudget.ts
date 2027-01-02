// Keep the selected preset and device limits as ceilings. Cut shadow and
// probe cost early, keeping the same shader variants as resolution falls.
// The first step only reduces shadows, reflections and light effects.
const scales=[1,1,.92,.82,.70,.60] as const
// A phone needs a larger first step to get a playable rate before the street
// has passed. It starts from 1.35 pixels per CSS pixel, so the smallest medium
// picture keeps .81. Less than that turns into blocks on a 3x screen.
const phoneScales=[1,1,.86,.76,.68,.60] as const
// What a device drops when its processor holds the frames up: parts too small
// to notice (a share of the view's height), then distant streets and the ring
// of full detail. Pixels cannot help there. A shorter view alone saved 9% of
// the draw calls of a drive, small parts save three times as much.
const reliefs=[
  {reach:1,ring:1,parts:0},
  {reach:.78,ring:.86,parts:.015},
  {reach:.62,ring:.72,parts:.025},
  {reach:.5,ring:.6,parts:.04}
] as const
export type Relief=typeof reliefs[number]
const most=reliefs.length-1
// New streets load after each step. Let that pass before judging the frames.
const reliefRest=1.5
// The processor is the limit when script fills this share of a frame.
const scriptBound=.6
// Once anything is reduced, aim for more than 43 frames a second and give
// back only from 51. The old limits of 36 to 45 ms parked phones at 25 fps.
const wanted=.0235,spare=.0195
const recoverySeconds=2,failedSeconds=20
// A cut to .82 or below removes a third to two thirds of the pixels. When
// frames get less than 7% shorter, the processor holds them up, not the pixels.
const helped=.93
const judgedStep=3
// Slower than 30 frames a second before the first move.
const heavyFrame=.033,heavyStep=4
// Wait between attempts whose answer is unlikely to change.
const firstWait=8,longestWait=160
// The full picture goes away again at once when the small one was this much
// faster. A held picture is judged anew when the load changes by as much.
const worthIt=.8
// Extra sharpness needs a steady 60 Hz, and leaves as soon as frames grow.
const sharpSeconds=6,sharpMean=.0175,sharpLimit=.0205,sharpGrowth=1.1
// New buffers stall a frame or two. Wait that many windows, then compare over
// the next few. Judging the stall itself took every sharp picture back.
const settling=2,trialEnds=8
// The shortest frame of the fastest screens we lock, see ProMotionPacer.
const fastFrame=1/120
// Less than this is not worth a new size of every buffer.
const smallestGain=1.12

// Once a GPU-bound device stays stuck at the absolute floor (step=max, level=max)
// below ~31 FPS for this many seconds, signal a preset downshift to low.
// Sustained >51 FPS at full quality signals headroom to recover back to medium.
const floorLimit=.032,floorHoldSeconds=8,headroomSeconds=15

// Only an offscreen city can change resolution without replacing the visible canvas.
// Keep the preset floor for presentation and let earned extra sharpness through.
export const presentationRatio=(city:number,base:number,offscreen:boolean)=>offscreen?Math.max(city,base):city

export class FrameBudget{
  private step=0
  private level=0
  private rest=0
  private busy=0
  private updateBusy=0
  private failed=failedSeconds
  private frames=0
  private elapsed=0
  private misses=0
  private peak=0
  private fast=0
  private resumed=false
  private trial=0
  private recovery=recoverySeconds
  private total=0
  private longest=0
  // Windows since the last change of size, and the mean at full size before it.
  private settled=0
  private full=0
  private hold=0
  private stuck=0
  // Step and mean of the small picture while the full one is on trial.
  private back=0
  private small=0
  private wait=firstWait
  private sharp=false
  private calm=0
  private normal=0
  private sharpWait=sharpSeconds
  private slow=0
  private floorHold=0
  private _exhausted=false
  private headroomHold=0
  private _headroom=false
  private locked=false
  // Frame time to return to when a try at 120 Hz ends in the lock again.
  private paced=0
  // `most` above one allows a larger picture while frames stay short. Half of
  // the extra comes first: a card short of memory meets the smaller buffers.
  private readonly most:number
  private readonly first:number
  private ceiling:number
  private readonly scales:readonly number[]
  constructor(most=1,phone=false){
    this.scales=phone?phoneScales:scales
    const half=1+(most-1)/2
    this.most=most
    this.ceiling=this.first=half>smallestGain?half:most
  }
  startReduced(){
    this.reset()
    this.step=this.scales.length-1
  }
  startLight(){
    this.reset()
    this.level=1
  }
  // `seconds` is one street frame timed behind the loading screen. A card that
  // needs this long ends up near this step anyway, seconds into the drive.
  // Higher relief also thins out players and traffic, so leave that to play.
  startFor(seconds:number){
    if(!(seconds>heavyFrame))return false
    this.step=Math.max(this.step,heavyStep)
    this.level=Math.max(this.level,1)
    this.full=Math.min(seconds,heavyFrame)
    this.rest=reliefRest
    return true
  }
  get scale(){return this.sharp?this.ceiling:this.scales[this.step]}
  get reduced(){return this.step>0}
  get relief():Relief{return reliefs[this.level]}
  get reliefLevel(){return this.level}
  // True once a GPU-bound device stayed stuck at max scale cut + max relief.
  get exhausted(){return this._exhausted}
  // True once a downgraded preset held steady >51 FPS with zero relief/scale cuts.
  get headroom(){return this._headroom}
  // For the anonymous frame statistics: resolution step and relief level.
  get steps(){return [this.step,this.level] as const}

  private clearWindow(){
    this.frames=this.elapsed=this.peak=this.misses=this.total=this.longest=this.busy=this.updateBusy=0
  }
  pause(){
    this.clearWindow()
    this.fast=this.calm=0
    this.resumed=true
  }
  reset(){
    this.step=this.level=this.rest=this.trial=this.settled=this.full=this.hold=this.stuck=this.back=0
    this.recovery=recoverySeconds
    this.failed=failedSeconds
    this.wait=firstWait
    this.sharp=false
    this.ceiling=this.first
    this.sharpWait=sharpSeconds
    this.slow=this.paced=0
    this.floorHold=0
    this._exhausted=false
    this.headroomHold=0
    this._headroom=false
    this.locked=false
    this.pause()
  }
  private relieve(){
    this.level++
    this.rest=reliefRest
    this.fast=this.settled=0
    this.miss()
    return true
  }
  // A step back that failed at once waits longer before the next try.
  private miss(){
    if(this.trial>0){
      this.recovery=this.failed
      this.failed=Math.min(longestWait,this.failed*2)
    }
    this.trial=0
  }
  // Back to every pixel, with the reduced effects kept.
  private restore(mean:number){
    this.back=this.step
    this.small=mean
    this.hold=this.wait
    this.step=1
    this.fast=this.trial=this.settled=this.stuck=0
    this.wait=Math.min(longestWait,this.wait*2)
  }
  // The pacer halves or doubles the frame rate by itself. Frames of another
  // length say nothing about the picture, so compare from the new rate on.
  pace(locked:boolean){
    if(locked===this.locked)return
    this.locked=locked
    this.clearWindow()
    this.calm=0
    if(!this.sharp){
      if(locked){this.ceiling=this.first;this.sharpWait=sharpSeconds}
      return
    }
    if(!locked){
      this.paced=this.normal
      this.normal=fastFrame
      this.settled=this.slow=0
    }else if(this.paced){
      this.normal=this.paced
      this.paced=0
      this.settled=trialEnds
    }else if(this.settled>=trialEnds)this.normal=2*fastFrame
  }
  // Fast steady frames earn the ceiling. Vsync hides the spare time, so the
  // only way to find out is to try, compare and take it back.
  private sharpen(mean:number,span:number){
    if(this.sharp){
      this.settled++
      // Only a card far too weak for the pixels is told so at once.
      if(this.settled<=settling&&!(this.settled===settling&&mean>1.75*this.normal&&mean>.03))return false
      if(this.settled<=settling)this.slow=1
      const trial=this.settled<=trialEnds
      this.slow=mean>(trial?Math.min(sharpLimit,this.normal*sharpGrowth):sharpLimit)?this.slow+1:0
      if(!trial)this.paced=0
      // One bad window is a street being built, not the price of the pixels.
      if(this.slow<2){
        if(trial||this.ceiling===this.most)return false
        // The first half is proven. Go on after the same steady time.
        this.calm=mean<sharpMean?this.calm+span:0
        if(this.calm<this.sharpWait)return false
        this.ceiling=this.most
        this.normal=mean
        this.settled=this.calm=0
        return true
      }
      this.calm=this.slow=this.paced=0
      this.sharpWait=Math.min(480,Math.max(trial?60:0,this.sharpWait*2))
      if(trial&&this.ceiling>this.first){
        // The screen keeps what it could show before the last step.
        this.ceiling=this.first
        this.settled=0
        return true
      }
      this.sharp=false
      this.ceiling=this.first
      return true
    }
    this.calm=this.step===0&&this.level===0&&mean<sharpMean?this.calm+span:0
    if(this.ceiling<=1||this.calm<this.sharpWait)return false
    this.sharp=true
    this.normal=mean
    this.settled=this.slow=0
    return true
  }
  // `work` is total JS frame time; `update` is non-render simulation/UI time
  // (script - render) when known, so update-bound phones relieve load at step 0
  // without blurring pixels first.
  sample(seconds:number,active=true,work=0,update=0){
    if(!active){this.pause();return false}
    // A resumed tab can report the entire hidden interval as one frame.
    if(this.resumed){this.resumed=false;return false}
    if(!Number.isFinite(seconds)||seconds<=0)return false

    // Ignore the worst frame in each half-second window. Capping each
    // contribution guarantees at least four samples even at very low FPS.
    const dt=Math.min(.14,seconds)
    this.elapsed+=dt
    this.peak=Math.max(this.peak,dt)
    this.total+=seconds
    this.longest=Math.max(this.longest,seconds)
    this.busy+=Math.min(work,seconds)
    this.updateBusy+=Math.min(update,seconds)
    if(dt>.029)this.misses++
    this.frames++
    if(this.elapsed<.5)return false
    const mean=(this.elapsed-this.peak)/(this.frames-1),span=this.elapsed
    // Comparisons need the real length of frames beyond the cap.
    const real=(this.total-this.longest)/(this.frames-1)
    const uneven=this.misses*3>=this.frames
    const busy=this.busy/this.frames
    const updateMean=this.updateBusy/this.frames
    const script=busy>scriptBound*this.total/this.frames
    const updateBound=updateMean>scriptBound*this.total/this.frames
    // Battery saving on an iPhone or MacBook paces every frame at 33.3 ms.
    // Allow small scheduling jitter (<= 38.5 ms) so a single 36 ms tick never
    // crushes resolution or triggers preset fallback to low.
    const capped=!script&&busy>0&&real>.0330&&real<.0342&&this.longest<.0385
    this.clearWindow()
    if(this.sharpen(real,span))return true
    if(this.sharp)return false
    this.hold=Math.max(0,this.hold-span)
    this.rest=Math.max(0,this.rest-span)

    // Steady 40 Hz keeps the full picture. Below it a smooth street matters more.
    const limit=this.step===0 ? (uneven ? wanted : .029) : wanted
    // Reclaim pixels before restoring expensive effects. Mixed 60/30
    // cadence must not immediately undo the first reduction.
    const ready=mean<spare&&!uneven
    this.fast=ready?this.fast+span:0
    if(this.back){
      // The load may have changed between the cut and its verdict.
      const back=this.back
      this.back=0
      this.full=real
      if(mean>limit&&this.small<real*worthIt){
        this.step=back
        this.fast=this.settled=this.stuck=this.hold=0
        return true
      }
    }else if(this.step===1&&this.hold&&(real*worthIt>this.full||real<this.full*worthIt))this.hold=0
    // Try the lighter street first when simulation/UI alone fills the frame
    // (even at step 0, avoiding a pointless pixel cut), or when total script
    // fills the frame after step 1.
    if((updateBound||script&&this.step)&&mean>limit&&this.level<most)return this.rest?false:this.relieve()
    const floor=this.step===this.scales.length-1
    if(floor&&this.level===most&&!script&&!capped&&mean>floorLimit){
      this.floorHold+=span
      if(this.floorHold>=floorHoldSeconds)this._exhausted=true
    }else if(!this.back)this.floorHold=0
    if(this.step===0&&this.level===0&&ready&&!script&&!capped){
      this.headroomHold+=span
      if(this.headroomHold>=headroomSeconds)this._headroom=true
    }else this.headroomHold=0
    if(floor&&mean>limit&&this.level<most&&!capped&&!this.rest)return this.relieve()
    const cut=mean>limit&&!floor&&!capped&&!(this.step&&(this.hold||this.rest))
    if(this.step>1&&this.full){
      this.settled++
      this.stuck=ready?0:this.stuck+span
      const judged=this.step>=judgedStep?this.settled>=1:!cut&&this.settled>=2
      if(!ready&&judged&&real>this.full*helped){
        if(this.level<most&&!capped){this.level++;this.rest=reliefRest}
        this.restore(real)
        return true
      }
      // The scene that needed the cut may be long gone.
      if(this.stuck>=this.wait){this.restore(real);return true}
    }else if(this.step===1&&this.hold>0){
      if(mean>limit&&this.level<most&&!capped){
        this.settled++
        if(this.settled>=2&&!this.rest)return this.relieve()
      }else if(mean<=limit)this.settled=0
    }
    if(cut){
      this.fast=this.settled=0
      if(this.step===1)this.full=real
      this.step++
      // Judge the smallest picture before thinning the street as well.
      if(this.step===this.scales.length-1)this.rest=reliefRest
      this.miss()
      return true
    }
    this.trial=Math.max(0,this.trial-span)
    // Returning streets have to load again. Hurry only with script to spare.
    const patience=this.step<=1&&this.level&&busy>.008?3*recoverySeconds:0
    if(this.fast<Math.max(this.recovery,patience))return false
    if(this.step<=1&&this.level>0){
      this.level--
      this.fast=this.settled=0
      this.trial=3
      this.recovery=recoverySeconds
      return true
    }
    if(!this.step)return false
    // Back off when a promotion immediately misses budget. Repeated
    // reallocations of the same render targets would stall the drive.
    this.step--
    if(!this.step)this.failed=failedSeconds
    this.fast=this.settled=0
    this.trial=3
    this.recovery=recoverySeconds
    return true
  }
}

// On high-refresh (>75 Hz) displays such as 120 Hz ProMotion, frames that
// miss the 8.33 ms budget alternate 8.33 ms <-> 16.67 ms and look juddery.
// Lock cleanly to every 2nd VSync (16.67 ms) when rolling work cannot hold
// 120 FPS, and unlock back to 120 Hz once work stays light for 3+ seconds.
// While locked, frames are 16.67 ms apart by design, so their spacing cannot
// tell whether the graphics card has recovered. Try 120 Hz instead, and wait
// twice as long after each try that fails.
const firstTry=3000,longestTry=60_000,provenMs=10_000
export class ProMotionPacer{
  private readonly samples=new Float64Array(15)
  private count=0
  private probed=false
  private _highRefresh=false
  private _locked=false
  private lastRaf=-1
  private lastPresent=-1
  private work=-1
  private span=-1
  private heavyMs=0
  private lightMs=0
  private wait=firstTry
  private freeMs=0

  get highRefresh(){return this._highRefresh}
  get locked(){return this._locked}

  // The picture that made frames heavy is gone, so its lock goes too.
  release(){
    this._locked=false
    this.heavyMs=this.lightMs=this.freeMs=0
    this.work=this.span=-1
  }

  pause(){
    this.lastRaf=-1
    this.lastPresent=-1
    this.span=-1
    this.heavyMs=0
    this.lightMs=0
  }

  shouldSkip(now:number,active:boolean){
    const raw=this.lastRaf>=0?now-this.lastRaf:0
    this.lastRaf=now
    if(!this.probed&&raw>2&&raw<100){
      this.samples[this.count++]=raw
      if(this.count>=this.samples.length){
        this.samples.sort()
        this._highRefresh=this.samples[3]<10.5
        this.probed=true
      }
    }
    if(!active){
      this.lastPresent=now
      return false
    }
    if(this._highRefresh&&this._locked&&this.lastPresent>=0&&now-this.lastPresent<14.0)return true
    this.lastPresent=now
    return false
  }

  record(workMs:number,spanMs:number){
    if(!this._highRefresh||!Number.isFinite(workMs)||workMs<0)return
    this.work=this.work<0?workMs:this.work+(workMs-this.work)*.15
    const dt=Number.isFinite(spanMs)&&spanMs>0?Math.min(140,spanMs):0
    if(dt>0)this.span=this.span<0?dt:this.span+(dt-this.span)*.15
    if(!this._locked){
      this.freeMs+=dt
      if(this.freeMs>=provenMs)this.wait=firstTry
      if(this.work>=7.2||this.span>=11.5){
        this.heavyMs+=dt
        if(this.heavyMs>=400){this._locked=true;this.heavyMs=0;this.lightMs=0}
      }else this.heavyMs=0
    }else if(this.work<6.0){
      this.lightMs+=dt
      if(this.lightMs>=this.wait){
        this._locked=false
        this.lightMs=this.heavyMs=this.freeMs=0
        this.wait=Math.min(longestTry,this.wait*2)
        // Forget the locked spacing, or it would count against the try.
        this.span=-1
      }
    }else this.lightMs=0
  }
}

// High quality has a separate ceiling. A moving car needs headroom for
// streaming. Wait for a sustained stop before paying for native pixels again.
export class RetinaBudget{
  native=false
  private quiet=0
  private span=0
  private samples=0
  private wait=2
  reset(){
    this.native=false
    this.quiet=this.span=this.samples=0
    this.wait=2
  }
  sample(dt:number,speed:number,reduced:boolean){
    const before=this.native
    if(Math.abs(speed)>1||reduced)this.reset()
    else if(dt>0&&dt<.25){
      if(this.native){
        // At rest keep native detail through a steady 35–60 fps. Back off
        // when slow frames dominate, with a longer wait after each failure.
        this.span+=Math.min(dt,.05)
        if(++this.samples===30){
          if(this.span>30*.030){
            this.native=false
            this.quiet=0
            this.wait=Math.min(60,this.wait*2)
          }
          this.samples=this.span=0
        }
      }else{
        // Judge the full stop. Alternating short and long frames can still
        // average 50–60 Hz even when individual frames exceed 19 ms.
        this.quiet+=dt
        this.samples++
        if(this.quiet>=this.wait){
          this.native=this.quiet<=this.samples*.022
          this.quiet=this.samples=0
        }
      }
    }
    return before!==this.native
  }
}

import {finish} from './startupWork.ts'
import {stand} from './standing.ts'
import {carriage,carry} from './recordedGait.ts'
import {entryTurn,landing,treadDepth,treadHeight,entryRoot,entryTime,floor,stance} from './boarding.ts'
import {AnimationClip,AnimationMixer,MathUtils,Object3D,Quaternion,QuaternionKeyframeTrack,Vector3,VectorKeyframeTrack} from 'three'

const forward=new Vector3(0,0,1),right=new Vector3(1,0,0),up=new Vector3(0,1,0)
const pos=(o:Object3D)=>o.getWorldPosition(new Vector3())
const place=(o:Object3D,p:Vector3)=>o.position.copy(o.parent!.worldToLocal(p.clone()))
export function rotate(o:Object3D,q:Quaternion){
  const basis=o.parent!.getWorldQuaternion(new Quaternion())
  o.quaternion.premultiply(basis.clone().invert().multiply(q).multiply(basis))
}

export function aim(joint:Object3D,from:Vector3,to:Vector3){
  const q=new Quaternion().setFromUnitVectors(from.normalize(),to.normalize())
  rotate(joint,q)
  return q
}

// Sam's feet are independent controls under the armature. Moving one
// alone leaves the trouser cuff behind. Solve the knee in the sagittal
// plane of this leg and carry its rotation into the shank.
export function leg(thigh:Object3D,calf:Object3D,foot:Object3D,target:Vector3,cuff:Vector3,direction=forward){
  const hip=pos(thigh),knee=pos(calf)
  const axis=target.clone().sub(hip),distance=axis.length()
  axis.normalize()
  // Lower-leg length measured in the neutral rig, before moving the pelvis.
  const a=knee.distanceTo(hip),b=.437
  const along=Math.min(a,(a*a-b*b+distance*distance)/(2*distance))
  const bend=direction.clone().addScaledVector(axis,-direction.dot(axis)).normalize()
  const shin=hip.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)))
  aim(thigh,knee.clone().sub(hip),shin.clone().sub(hip))
  // The ankle controller stays on the floor when the pelvis moves.
  // Aim the actual skinned shank, not the vector to that fixed controller.
  aim(calf,calf.localToWorld(cuff.clone()).sub(pos(calf)),target.clone().sub(shin))
  place(foot,target)
}

const smooth=MathUtils.smoothstep
export const walkSpeed=1.7
const period=.9
// Length is the root travel over two steps at unit scale. The first
// clip retains the player's authored speed and Walk binding.
export const strides=[
  {name:'Walk',length:walkSpeed*period},
  {name:'WalkRegular',length:1.365},
  {name:'WalkEasy',length:1.19},
] as const
export const strikeRatio=.37/strides[0].length
function step(t:number,side:number,length:number){
  const swing=Math.max(0,(t-.55)/.45)
  const pitch=-.22*(1-smooth(t,0,.105))+.69*smooth(t,.409,.623)-.91*smooth(t,.653,.916)
  // Pivot about the planted heel, then the ball of the foot. Counter
  // travel while grounded so the sole stays put as the root translates.
  const heel=-.034,toe=.172
  const pivot=pitch<0?heel:toe
  // Clear the departing toe, skim the ground as the feet pass,
  // then raise the forefoot before the next heel contact.
  const pass=smooth(t,.665,.78)-smooth(t,.78,.895)
  const arc=Math.sin(Math.PI*swing)
  const lift=arc*(.05-.042*pass)+.009*Math.sin(Math.PI*smooth(t,.91,1))
  // A sharp change of pivot during flight briefly bends the knee
  // backwards along its path. Round the heel/toe envelope in air only.
  const tilt=Math.sin(pitch)
  const roll=.5*(toe+heel)*tilt+Math.hypot(.5*(toe-heel)*tilt,.015*arc*arc)
  const y=.073*Math.cos(pitch)+roll+lift
  const z=strikeRatio*length+length*(smooth(swing,0,1)-t)+.073*Math.sin(pitch)+pivot*(1-Math.cos(pitch))
  return {target:new Vector3(side*(.082+.016*arc*arc),y,z),pitch}
}

// Pelvis height in metres of someone standing, then at successive support phases on Sam's rig.
// Shorter steps need less drop into double support. The periodic spline
// preserves velocity when support switches from one leg to the other.
const standing=.945
// Hip to ankle with the knee a few degrees short of locking.
const straight=.8672
const heights=[.872,.891,.912,.931,.942,.938,.918,.889]
function walkHeight(phase:number,length:number){
  const t=phase*2*heights.length,i=Math.floor(t),u=t-i
  const at=(k:number)=>heights[(i+k+heights.length)%heights.length]
  const [a,b,c,d]=[at(-1),at(0),at(1),at(2)]
  const y=b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
  return .942+(y-.942)*(length/strides[0].length)**2
}

// The runner is procedural like the walk. The authored clip dropped the
// pelvis 19 cm into a lunge during flight and peaked at mid-stance, the
// inverse of a run, and planted each shoe 46 cm ahead of the hip.
// Cadence of 176 steps a minute at 4.5 m/s, a quarter of each cycle on
// the ground. Both clips put the right heel down at phase zero so the
// walker can lock their phases while blending.
export const runSpeed=4.5
export const runPeriod=.68
export const runLength=runSpeed*runPeriod
const contactShare=.26,touchdown=.2,toeOff=.72,touchPitch=-.06
// Ankle over a sole that rolls about the heel (pitch<0) or the ball.
// The run rolls further onto the rounded toe cap than the walk.
function planted(z:number,pitch:number){
  const heel=-.034,toe=.184,tilt=Math.sin(pitch),pivot=pitch<0?heel:toe
  const y=.073*Math.cos(pitch)+.5*(toe+heel)*tilt+Math.abs(.5*(toe-heel)*tilt)
  return {y,z:z+.073*tilt+pivot*(1-Math.cos(pitch))}
}
const touch=planted(touchdown,touchPitch),liftoff=planted(touchdown-runLength*contactShare,toeOff)
export function runStep(t:number,side:number){
  if(t<contactShare){
    // Land on the midfoot under the knee, then roll onto the ball while
    // the root passes over it. The ball holds still until toe-off.
    const pitch=touchPitch*(1-smooth(t,0,.06))+toeOff*smooth(t,.09,contactShare)
    const {y,z}=planted(touchdown-runLength*t,pitch)
    return {target:new Vector3(side*.07,y,z),pitch}
  }
  const s=(t-contactShare)/(1-contactShare),reach=touchdown+.07
  // Fold the heel towards the seat behind the hip, drive the knee through,
  // reach forward and draw the foot back just before it meets the ground.
  const z=liftoff.z+(reach-liftoff.z)*smooth(s,0,.82)-(reach-touch.z)*smooth(s,.82,1)-.07*Math.sin(Math.PI*Math.min(1,s/.35))
  const y=MathUtils.lerp(liftoff.y,touch.y,smooth(s,0,1))+.33*Math.sin(Math.PI*s**.7)**1.3
  const fold=smooth(s,0,.55)
  const pitch=toeOff*(1-fold)+.2*Math.sin(Math.PI*fold)+touchPitch*smooth(s,.55,.9)
  return {target:new Vector3(side*(.07+.01*Math.sin(Math.PI*s)),y,z),pitch}
}
// Lowest at mid-stance as the knee absorbs the landing, highest in flight.
export function runHeight(phase:number){
  return .905-.028*Math.cos(4*Math.PI*(phase-contactShare/2))
}

// Denser keys at the high knee bend keep the independently driven
// shoe within 5 mm of the trouser cuff between samples.
export const entryFrames=96
type Entry={t:number;coach:boolean;exit:boolean}
const landingWeight=(t:number,side:number)=>side===1?smooth(t,.609,.86):smooth(t,.805,.978)
function stepUp({t,coach,exit}:Entry,side:number){
  const {forward,up}=entryRoot(t,coach)
  const start=stance(coach)
  const tread=treadHeight(coach),depth=treadDepth(coach)
  // Lift the toe before crossing the sill. Keep the planted ankle fixed
  // in vehicle space while the body moves through the opening.
  const toe=stand(side).z
  let y=0,z=exit?-toe:toe
  function move(a:number,b:number,h:number,d:number){
    const f=smooth(t,a,b)
    y+=h*smooth(f,0,.8)+.083*Math.sin(Math.PI*f)
    z+=d*smooth(t,a+(b-a)*.19,b)
  }
  if(side===1){
    move(0,.29,tread,depth-z)
    move(.55,.86,floor(coach)-tread,0)
  }else{
    move(.234,.605,floor(coach),start-.62-z)
    move(.765,.978,0,0)
  }
  const target=new Vector3(stand(side).x,y+.073-up,z-forward)
  // On descent the rider faces the kerb. Keep the same tread and
  // deck contacts in vehicle space, with the toes pointing out.
  if(exit){
    target.z=MathUtils.lerp(forward-z,forward-(start-.08)+toe,landingWeight(t,side))
    return target
  }
  const end=landing(t,coach,side)
  end.y=target.y
  return target.lerp(end,landingWeight(t,side))
}

// Solve the elbow below the shoulder-to-wrist axis. A fixed elbow
// target flips the forearm as the shoulder travels past the post.
function holdRail({t,coach}:Entry,arm:Object3D,elbow:Object3D,hand:Object3D,palm:Object3D){
  const grip=smooth(t,.04,.264)*(1-smooth(t,.38,.595))
  if(!grip)return
  const {up,forward}=entryRoot(t,coach)
  const rail=new Vector3(coach?.339:.472,1.485-up,stance(coach)-(coach?.892:.715)-forward)
  const target=rail.clone().add(new Vector3(-.053,-.05,-.044))
  reachFor(arm,elbow,hand,palm,target,new Vector3(.095,-.56,-1),new Vector3(.055,.051,.043),grip)
}

export function reachFor(arm:Object3D,elbow:Object3D,hand:Object3D,palm:Object3D,target:Vector3,pole:Vector3,fingers:Vector3,grip:number){
  const shoulder=pos(arm),wrist=pos(hand)
  const axis=target.sub(shoulder),d=axis.length()
  const a=shoulder.distanceTo(pos(elbow)),b=wrist.distanceTo(pos(elbow))
  const length=MathUtils.clamp(d,Math.abs(a-b)+.02,a+b-.006)
  axis.normalize()
  const along=(a*a-b*b+length*length)/(2*length)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  const bend=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  const reach=axis.multiplyScalar(length).sub(bend)
  const steer=(a:Object3D,b:Object3D,to:Vector3)=>{
    const dir=pos(b).sub(pos(a))
    aim(a,dir.clone(),dir.lerp(to,grip))
  }
  steer(arm,elbow,bend)
  steer(elbow,hand,reach)
  steer(hand,palm,fingers)
}

export const riseDuration=1.52
// The recorded waits last about this long before they repeat.
const waitPeriod=7.6
function pose(bones:Map<string,Object3D>,cuffs:Map<Object3D,Vector3>,motion:string,phase:number,length:number,rise:number,entry?:Entry,waitingSide=0,manner='',gait=motion){
  const bone=(name:string)=>bones.get(name)!
  const pelvis=bone('pelvis'),idle=motion==='Idle',running=motion==='Run'
  const cycle=phase*Math.PI*2
  const hips=pos(pelvis),turned=new Quaternion()
  const pocket=waitingSide?smooth(phase,.055,.23)-smooth(phase,.702,.89):0
  const seated=1-smooth(rise,.26,.91)
  const tuck=entry?smooth(entry.t,.02,.28)*(1-smooth(entry.t,.71,.99)):0
  const upright=(1-seated)*(entry?1-smooth(entry.t,0,.2)+smooth(entry.t,.9,1):1)
  // Who walks or waits moves as recorded; who sits is posed below.
  const body=carriage(gait,phase,upright)
  const sole=(side:number)=>{
    const t=(phase+(side===1?.5:0))%1
    return running?runStep(t,side)
      :entry?{target:stepUp(entry,side),pitch:0}
      :idle?{target:new Vector3(stand(side).x,.073,stand(side).z),pitch:0}:step(t,side,length)
  }
  const lean=(entry?.exit?.32:.59)*tuck+(manner==='slump'?.62:manner==='ease'?-.02:.03)*seated+.61*(smooth(rise,0,.34)-smooth(rise,.37,.95))
  {
    // A runner's narrow track needs less sway over the support foot.
    const sway=idle?0:running?-.012*Math.sin(cycle+Math.PI*contactShare):-.023*Math.sin(cycle)
    // The loaded knee stays a little soft instead of locking straight.
    const centre=new Vector3(sway,idle?standing:running?runHeight(phase):walkHeight(phase,length),hips.z+(idle?.055:0))
    if(body)centre.add(body.sway)
    if(entry){
      centre.y-=.092*tuck*(1-.52*smooth(entry.t,.31,.53))
      centre.x+=.067*(smooth(entry.t,.17,.35)-2*smooth(entry.t,.47,.62)+smooth(entry.t,.79,.96))
      for(const side of [1,-1]){
        const foot=stepUp(entry,side)
        const reach=Math.sqrt(Math.max(0,.845**2-(foot.z-centre.z)**2))
        centre.y=Math.min(centre.y,foot.y+reach)
      }
    }
    if(rise<1){
      // Move the head over the feet before lifting the hips. Both shoes
      // keep the idle targets until the pedestrian starts walking.
      centre.x*=1-.84*seated
      centre.y=MathUtils.lerp(centre.y,.594,seated)
      centre.z=MathUtils.lerp(centre.z,manner==='slump'?-.56:-.59,1-smooth(rise,.13,.81))
    }
    place(pelvis,centre)
    const twist=running?.11*Math.cos(cycle+.3):.015*Math.cos(cycle)*seated
    turned.setFromAxisAngle(up,twist)
    rotate(pelvis,turned)
    rotate(bone('spine_01'),new Quaternion().setFromAxisAngle(up,-2.1*twist))
    if(body){
      const hip=(side:number)=>pos(bone(side===1?'thigh_l':'thigh_r'))
      const level=[1,-1].map(side=>hip(side).y)
      carry(body,bone,rotate)
      // Turning the pelvis lifts one hip and drops the other. The leg that
      // carries the weight keeps its length, and no leg is pulled straight.
      const load=.5-.5*Math.sin(cycle-.35)
      const drop=[1,-1].map((side,i)=>{
        const at=hip(side),to=sole(side).target,rise=at.y-level[i],flat=Math.hypot(at.x-to.x,at.z-to.z)
        return {rise,spare:to.y+Math.sqrt(straight**2-flat**2)-at.y}
      })
      const even=idle?0:-MathUtils.lerp(drop[1].rise,drop[0].rise,load)
      centre.y+=Math.min(even,drop[0].spare,drop[1].spare)
      place(pelvis,centre)
    }
    if(seated&&manner!=='slump'){
      // A seat tips the pelvis back and flattens the loins. The shoulder
      // blades rest on the backrest, the chest rounds and the chin comes forward.
      const ease=manner==='ease'?1.25:1
      rotate(pelvis,new Quaternion().setFromAxisAngle(right,-.3*ease*seated))
      rotate(bone('spine_03'),new Quaternion().setFromAxisAngle(right,.15*ease*seated))
      rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(right,.1*ease*seated))
    }
    // Runners incline the whole trunk from the hips, not just the chest.
    const incline=lean+(running?.11:0)
    if(incline){
      rotate(bone('spine_01'),new Quaternion().setFromAxisAngle(right,incline))
      rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(right,-incline*.48))
    }
    if(manner==='aside'){
      // Half turned to whoever sits next, or to the street on that side.
      rotate(bone('spine_01'),new Quaternion().setFromAxisAngle(up,.2))
      rotate(bone('spine_03'),new Quaternion().setFromAxisAngle(up,.14))
      rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(up,.3))
      rotate(bone('spine_02'),new Quaternion().setFromAxisAngle(forward,-.07))
    }
    if(!idle){
      // The chest flexes most as the supporting knee absorbs the load.
      const load=running?Math.cos(2*cycle-2*Math.PI*contactShare)*.026:0
      rotate(bone('spine_02'),new Quaternion().setFromAxisAngle(right,.03+load))
      rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(right,-.022-load*.67))
      // Counterbalance the pelvis over the supporting leg. Keep the gaze
      // level through the weight transfer and leave the foot targets alone.
      const roll=running?.03*Math.sin(cycle+Math.PI*contactShare):0
      rotate(bone('spine_02'),new Quaternion().setFromAxisAngle(forward,roll))
      rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(forward,-roll*.78))
    }
    rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(up,.7*twist))
    // The neutral clip carries the chin ahead of the chest.
    rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(right,-.1))
    rotate(bone('head'),new Quaternion().setFromAxisAngle(right,.07))
    if(idle){
      // The head leads the upper body into a glance, then linger. Slow sinusoidal
      // head turns read as continuous swivelling on a stationary pedestrian.
      const glance=(start:number,end:number)=>smooth(phase,start,start+.061)-smooth(phase,end,end+.091)
      const turn=(.66*glance(.056,.243)-.45*glance(.54,.758))*seated
      rotate(bone('spine_03'),new Quaternion().setFromAxisAngle(up,.16*turn))
      rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(up,.41*turn))
      rotate(bone('head'),new Quaternion().setFromAxisAngle(up,.43*turn))
      rotate(bone('head'),new Quaternion().setFromAxisAngle(right,.044+(.115*glance(.37,.468)+.025*Math.sin(cycle*2))*seated))
      // Between glances the trunk is never still: breath lifts the chest, and
      // a sitter shifts on the seat.
      const settle=Math.sin(2*cycle+.8)+.5*Math.sin(3*cycle+2.1),breath=Math.sin(2*cycle)
      const loose=3.8*seated
      rotate(bone('spine_02'),new Quaternion().setFromAxisAngle(forward,.014*loose*settle))
      rotate(bone('spine_02'),new Quaternion().setFromAxisAngle(right,.008*loose*Math.sin(2*cycle+1)-.011*breath))
      rotate(bone('spine_03'),new Quaternion().setFromAxisAngle(up,.018*loose*Math.sin(2*cycle+2.6)))
      rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(forward,-.015*loose*settle))
      rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(right,.009*breath))
    }
  }
  for(const side of [1,-1]){
    const joint=(name:string)=>bone(name+(side===1?'_l':'_r'))
    const foot=joint('foot'),t=(phase+(side===1?.5:0))%1
    const {target,pitch}=sole(side)
    // Sitters put one foot out and draw the other in, or swing both aside.
    if(manner==='ease')target.add(new Vector3(-side*.02,0,side===1?.045:-.1))
    if(manner==='aside')target.add(new Vector3(side===1?.03:.075,0,side===1?-.11:.02))
    leg(joint('thigh'),joint('calf'),foot,target,cuffs.get(foot)!)
    rotate(foot,new Quaternion().setFromAxisAngle(right,pitch))
    if(idle)rotate(foot,new Quaternion().setFromAxisAngle(up,stand(side).yaw*(entry?1-landingWeight(entry.t,side):1)))
    if(entry&&!entry.exit){
      // Turn the shoe during the swing, then counter the cabin yaw on contact.
      const yaw=entryTurn(1)*landingWeight(entry.t,side)-entryTurn(entry.t)
      rotate(foot,new Quaternion().setFromAxisAngle(up,yaw))
    }
    const arm=joint('upperarm'),elbow=joint('lowerarm'),hand=joint('hand')
    // The runner's arm is furthest back as the same-side knee drives through.
    const balance=entry?.exit?.075*side*Math.sin(2*Math.PI*entry.t)*tuck:0
    const reach=idle?balance+.084*tuck:running?-.19*Math.cos(2*Math.PI*(t-.93)):-.016
    const follow=idle||running?reach:.05
    const lap=smooth(seated,0,1)
    const upper=new Vector3(side*(.052-(idle?.016:running?0:.011)*(1-lap)*(1-tuck)),-.24,reach-(running?.11:.04)+lap*.088)
    const swing=body?.arms[side as 1|-1]
    if(swing)upper.addScaledVector(swing.upper,.25)
    aim(arm,pos(elbow).sub(pos(arm)),upper)
    // A runner folds the elbow past a right angle as the hand rises towards
    // the chest and opens it behind the hip. The hand drifts to the midline.
    const fold=Math.atan2(upper.z,-upper.y)+1.64+.2*reach/.19
    const pump=new Vector3(-side*(.03+.12*Math.max(0,reach)),-Math.cos(fold),Math.sin(fold))
    const fore=new Vector3(-side*(.008+lap*.061),-.25+lap*.163,.068+follow+lap*.157)
    if(swing)fore.addScaledVector(swing.fore,.27)
    aim(elbow,pos(hand).sub(pos(elbow)),running?pump:fore)
    // Aiming the wrist alone leaves both palms facing backwards. Roll
    // the forearm around its own axis before aiming the knuckles so the
    // turn is spread along the sleeve and never moves the wrist target.
    const relaxed=(1-lap)*(1-tuck)
    const roll=relaxed*(running?.58:idle?.86:.89+.073*Math.cos(2*Math.PI*t))
    const axis=pos(hand).sub(pos(elbow)).normalize()
    rotate(elbow,new Quaternion().setFromAxisAngle(axis,-side*roll))
    const palm=joint('middle_01')
    aim(hand,pos(palm).sub(pos(hand)),running?pump.setY(pump.y-.75):new Vector3(-side*.008,-.105+.068*lap,idle?.012+reach*.27+.095*lap:.011+(swing?.fore.z??0)*.08))
    // Let the elbows follow the moving shoulders while the wrists rest
    // on the thighs. Release the hands before the pelvis clears the seat.
    if(lap){
      const support=pos(joint('thigh')).lerp(pos(joint('calf')),.61)
      support.add(new Vector3(side*.027,.137,0))
      reachFor(arm,elbow,hand,palm,support,new Vector3(side*.55,-.45,-1),new Vector3(-side*.018,-.032,.104),1-smooth(rise,.025,.35))
    }
    if(manner==='slump'){
      // Forearms on the thighs, hands loosely together between the knees.
      const knees=pos(joint('calf')).lerp(pos(bone(side===1?'calf_r':'calf_l')),.5)
      reachFor(arm,elbow,hand,palm,knees.add(new Vector3(side*.062,.085+side*.012,.03)),new Vector3(side*.8,-.35,-.6),new Vector3(-side*.07,-.055,.075),1)
    }
    if(manner==='ease'){
      // Hands folded in the lap, one on the other.
      const folded=pos(pelvis).add(new Vector3(side*.05,.1+side*.014,.235+side*.012))
      reachFor(arm,elbow,hand,palm,folded,new Vector3(side*.75,-.5,-.6),new Vector3(-side*.1,-.02,.035),1)
    }
    if(manner==='aside'&&side===-1){
      // This hand holds the edge of the seat and takes some of the weight.
      const edge=pos(pelvis).add(new Vector3(-.25,-.02,.07))
      reachFor(arm,elbow,hand,palm,edge,new Vector3(-.4,.1,-1),new Vector3(-.03,-.06,.085),1)
    }
    if(pocket&&side===waitingSide){
      const target=pos(pelvis).add(new Vector3(side*.203,.091,.108))
      reachFor(arm,elbow,hand,palm,target,new Vector3(side*.55,-.23,-1),new Vector3(-side*.019,-.105,.014),pocket)
      // The thumb rests at the pocket opening. Keep the fingers pointing
      // down the thigh rather than curling across the front of the trousers.
      rotate(hand,new Quaternion().setFromAxisAngle(pos(palm).sub(pos(hand)).normalize(),side*.79*pocket))
    }
    if(entry&&!entry.exit&&side===1)holdRail(entry,arm,elbow,hand,palm)
    // The neutral clip already flexes the fingers. Ease the knuckle more
    // than the middle joint when the hand is hanging free. Keep the rail,
    // pocket, lap and running grips independent of this correction.
    const grip=entry&&!entry.exit&&side===1?smooth(entry.t,0,.055):0
    const hanging=running?0:relaxed*(1-grip)*(1-(side===waitingSide?pocket:0))
    if(hanging){
      const thumb=joint('thumb_01')
      const dir=pos(joint('thumb_03')).sub(pos(thumb))
      const down=pos(palm).sub(pos(hand)).normalize().multiplyScalar(dir.length())
      aim(thumb,dir.clone(),dir.lerp(down,.32*hanging))
    }
    const knuckles=pos(joint('index_01')).sub(pos(joint('pinky_01'))).normalize()
    for(const [i,digit] of ['index','middle','ring','pinky'].entries()){
      const curl=.167+.038*i-(side===waitingSide?.24*pocket:0)+.027*relaxed*Math.cos(2*Math.PI*(t-.13))+(running?.23:0)+(side===1?.31*tuck:0)-.22*lap
      for(const phalanx of ['01','02']){
        const angle=curl-hanging*(phalanx==='01'?.26+.026*i:.083)
        rotate(joint(digit+'_'+phalanx),new Quaternion().setFromAxisAngle(forward,-side*angle))
        // A runner's hand points forward, so curling about the body axis
        // would only twist it. Close a loose fist across the knuckles.
        if(running)rotate(joint(digit+'_'+phalanx),new Quaternion().setFromAxisAngle(knuckles,-side*.7))
      }
    }
  }
}

// Retarget once, before the crowd atlas and the player mixer bind. Restore
// every local transform between samples as the mixer skips constant tracks.
export function naturalStride(body:Object3D,clips:AnimationClip[]){
  return finish(strideSteps(body,clips))
}

export function* strideSteps(body:Object3D,clips:AnimationClip[]){
  const bones=new Map<string,Object3D>()
  body.traverse(o=>{if(o.name&&!bones.has(o.name))bones.set(o.name,o)})
  // Capture the ankle socket in bind space before any clip retargets it.
  const cuffs=new Map<Object3D,Vector3>()
  for(const side of ['l','r']){
    const foot=bones.get('foot_'+side)!
    cuffs.set(foot,bones.get('calf_'+side)!.worldToLocal(pos(foot)))
  }
  const mixer=new AnimationMixer(body)
  const idle=AnimationClip.findByName(clips,'Idle')!
  const result:AnimationClip[]=[]
  for(const clip of clips){
    if(clip.name==='Walk'){
      for(const {name,length} of strides)result.push(yield* generate(clip,name,length))
    }else result.push(yield* generate(clip,clip.name,strides[0].length))
  }
  for(const name of ['WaitLeft','WaitRight','Bench','BenchSlump','BenchEase','BenchAside','Rise','BoardCoach','BoardVan','ExitVan'])
    result.push(yield* generate(idle,name,0))
  return result
  function* generate(clip:AnimationClip,name:string,length:number){
    if(!['Idle','Walk','Run'].includes(clip.name))return clip
    const striding=clip.name==='Walk'||clip.name==='Run',rising=name==='Rise',boarding=name==='BoardCoach'||name==='BoardVan'||name==='ExitVan'
    // Both gaits start from one neutral pose. Keep the breathing clip
    // for the idle states.
    const source=striding?idle:clip
    const duration=boarding?entryTime:rising?riseDuration:clip.name==='Run'?runPeriod:striding?period:waitPeriod
    const count=boarding?entryFrames:rising?32:striding?48:128
    const times=Array.from({length:count+1},(_,i)=>i/count*duration)
    const tracks=source.tracks.filter(t=>!t.name.endsWith('.scale')).map(track=>{
      const [name,key]=track.name.split('.')
      const node=bones.get(name)!
      return {track,node,key,values:[] as number[]}
    })
    mixer.clipAction(source).play()
    for(let i=0;i<=count;i++){
      yield
      mixer.setTime(striding||rising||boarding?0:i%count/count*clip.duration)
      const saved=tracks.map(({node,key})=>key==='quaternion'?node.quaternion.clone():node.position.clone())
      pose(bones,cuffs,clip.name,rising||boarding?0:i%count/count,length,rising?i/count:name.startsWith('Bench')?0:1,
        boarding?{coach:name==='BoardCoach',exit:name==='ExitVan',t:i/count}:undefined,name==='WaitLeft'?1:name==='WaitRight'?-1:0,
        ({BenchSlump:'slump',BenchEase:'ease',BenchAside:'aside'} as Record<string,string>)[name],rising||boarding?'Idle':name)
      for(const {node,key,values} of tracks){
        values.push(...(key==='quaternion'?node.quaternion:node.position).toArray())
      }
      tracks.forEach(({node,key},j)=>{
        if(key==='quaternion')node.quaternion.copy(saved[j] as Quaternion)
        else if(key==='position')node.position.copy(saved[j] as Vector3)
      })
    }
    mixer.stopAllAction()
    mixer.uncacheRoot(body)
    const generated=tracks.map(({track,key,values})=>{
      const Track=key==='quaternion'?QuaternionKeyframeTrack:VectorKeyframeTrack
      return new Track(track.name,times,values).optimize()
    })
    return new AnimationClip(name,duration,[...generated,...source.tracks.filter(t=>t.name.endsWith('.scale'))])
  }
}

import {AnimationClip,AnimationMixer,MathUtils,Object3D,Quaternion,QuaternionKeyframeTrack,Vector3,VectorKeyframeTrack} from 'three'

const forward=new Vector3(0,0,1),right=new Vector3(1,0,0),up=new Vector3(0,1,0)
const pos=(o:Object3D)=>o.getWorldPosition(new Vector3())
const place=(o:Object3D,p:Vector3)=>o.position.copy(o.parent!.worldToLocal(p.clone()))
function rotate(o:Object3D,q:Quaternion){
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
function leg(thigh:Object3D,calf:Object3D,foot:Object3D,target:Vector3){
  const hip=pos(thigh),knee=pos(calf),ankle=pos(foot)
  const axis=target.clone().sub(hip),distance=axis.length()
  axis.normalize()
  // Lower-leg length measured in the neutral rig, before moving the pelvis.
  const a=knee.distanceTo(hip),b=.437
  const along=Math.min(a,(a*a-b*b+distance*distance)/(2*distance))
  const bend=forward.clone().addScaledVector(axis,-axis.z).normalize()
  const shin=hip.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)))
  const delta=aim(thigh,knee.clone().sub(hip),shin.clone().sub(hip))
  aim(calf,ankle.sub(knee).applyQuaternion(delta),target.clone().sub(shin))
  place(foot,target)
}

const smooth=MathUtils.smoothstep
export const walkSpeed=1.7
const period=.9
function step(t:number,side:number){
  const length=walkSpeed*period
  const swing=Math.max(0,(t-.55)/.45)
  const pitch=-.22*(1-smooth(t,0,.105))+.68*smooth(t,.38,.585)-.9*smooth(t,.61,.934)
  // Pivot about the planted heel, then the ball of the foot. Counter
  // travel while grounded so the sole stays put as the root translates.
  const pivot=pitch<0?-.034:.172
  const y=.073*Math.cos(pitch)+pivot*Math.sin(pitch)+.061*Math.sin(Math.PI*swing)
  const z=.37+length*(smooth(swing,0,1)-t)+.073*Math.sin(pitch)+pivot*(1-Math.cos(pitch))
  return {target:new Vector3(side*.085,y,z),pitch}
}

function pose(body:Object3D,motion:string,phase:number){
  const bone=(name:string)=>body.getObjectByName(name)!
  const pelvis=bone('pelvis'),idle=motion==='Idle',running=motion==='Run'
  const cycle=phase*Math.PI*2
  const hips=pos(pelvis)
  if(!running){
    const sway=idle?.031*Math.cos(cycle):-.023*Math.sin(cycle)
    place(pelvis,new Vector3(sway,idle?hips.y-.01:.896-.024*Math.cos(2*cycle),hips.z))
    const twist=(idle?.015:.093)*Math.cos(cycle)
    rotate(pelvis,new Quaternion().setFromAxisAngle(up,twist))
    rotate(bone('spine_01'),new Quaternion().setFromAxisAngle(up,-1.83*twist))
    if(!idle)rotate(bone('spine_02'),new Quaternion().setFromAxisAngle(right,.055))
    rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(up,.7*twist))
    if(idle){
      // The head leads the upper body into a glance, then linger. Slow sinusoidal
      // head turns read as continuous swivelling on a stationary pedestrian.
      const glance=(start:number,end:number)=>smooth(phase,start,start+.061)-smooth(phase,end,end+.091)
      const turn=.66*glance(.056,.243)-.45*glance(.54,.758)
      rotate(bone('spine_03'),new Quaternion().setFromAxisAngle(up,.16*turn))
      rotate(bone('neck_01'),new Quaternion().setFromAxisAngle(up,.41*turn))
      rotate(bone('head'),new Quaternion().setFromAxisAngle(up,.43*turn))
      rotate(bone('head'),new Quaternion().setFromAxisAngle(right,.044+.115*glance(.37,.468)+.025*Math.sin(cycle*2)))
    }
  }
  for(const side of [1,-1]){
    const joint=(name:string)=>bone(name+(side===1?'_l':'_r'))
    const foot=joint('foot'),t=(phase+(side===1?.5:0))%1
    const {target,pitch}=running?{target:pos(foot).setX(side*.073),pitch:.78*smooth(pos(foot).y,.085,.34)*smooth(-pos(foot).z,-.24,.16)}
      :idle?{target:new Vector3(side*.126,.073,.012+side*.042),pitch:0}:step(t,side)
    leg(joint('thigh'),joint('calf'),foot,target)
    rotate(foot,new Quaternion().setFromAxisAngle(right,pitch))
    const arm=joint('upperarm'),elbow=joint('lowerarm'),hand=joint('hand')
    const reach=idle?.021*Math.sin(cycle+side):running?-.175*target.z/.46:-.096*Math.cos(2*Math.PI*(t-.032))
    aim(arm,pos(elbow).sub(pos(arm)),new Vector3(side*.052,-.24,reach-(running?.09:.04)))
    aim(elbow,pos(hand).sub(pos(elbow)),new Vector3(-side*.008,running?-.046+.67*reach:-.25,running?.222+.18*reach:.068+reach))
    // Bias the knuckles inwards and relax the fingers progressively.
    const palm=joint('middle_01')
    aim(hand,pos(palm).sub(pos(hand)),new Vector3(-side*.008,running?-.022+.25*reach:-.105,running?.098:.012+reach*.27))
    for(const [i,digit] of ['index','middle','ring','pinky'].entries()){
      const curl=.16+.042*i+(running?.23:0)
      for(const phalanx of ['01','02']){
        rotate(joint(digit+'_'+phalanx),new Quaternion().setFromAxisAngle(forward,-side*curl))
      }
    }
  }
}

// Retarget once, before the crowd atlas and the player mixer bind. Restore
// every local transform between samples as the mixer skips constant tracks.
export function naturalStride(body:Object3D,clips:AnimationClip[]){
  const mixer=new AnimationMixer(body)
  const idle=AnimationClip.findByName(clips,'Idle')!
  return clips.map(clip=>{
    if(!['Idle','Walk','Run'].includes(clip.name))return clip
    const walking=clip.name==='Walk'
    // The walk starts from one neutral pose. Keep the breathing clip
    // and the runner's authored flight phases for their respective states.
    const source=walking?idle:clip
    const duration=walking?period:clip.duration
    const count=walking?48:96
    const times=Array.from({length:count+1},(_,i)=>i/count*duration)
    const tracks=source.tracks.filter(t=>!t.name.endsWith('.scale')).map(track=>{
      const [name,key]=track.name.split('.')
      const node=body.getObjectByName(name)!
      return {track,node,key,values:[] as number[]}
    })
    mixer.clipAction(source).play()
    for(let i=0;i<=count;i++){
      mixer.setTime(walking||i===count?0:times[i])
      const saved=tracks.map(({node,key})=>key==='quaternion'?node.quaternion.clone():node.position.clone())
      pose(body,clip.name,i%count/count)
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
    return new AnimationClip(clip.name,duration,[...generated,...source.tracks.filter(t=>t.name.endsWith('.scale'))])
  })
}

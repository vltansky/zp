import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {reachFor,rotate} from '../stride.ts'

// Supporters' poses baked once from Sam's idle on a copy of his skeleton, in
// the layout of the pedestrian atlas (crowd.ts): one row per frame, four texels
// per bone. The scanned people (realPeople.ts) skin to the same bones.
// The players on the pitch take the last five: the walk and the run of the
// street, a kick, a run with both arms up and a keeper's stretch.
export const poseFrames=16
const poseNames=['idle','bounce','clap','scarf','pump','wave','seated','seatClap','jog','run','kick','celebrate','dive'] as const
export type PoseName=typeof poseNames[number]
export const poseRow=(p:PoseName)=>poseNames.indexOf(p)*(poseFrames+1)

const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

export type Baked={texture:T.DataTexture;bones:number;names:string[];index:(name:string)=>number;bind:(name:string)=>T.Vector3}

export function bakePoses(source:T.Object3D,clips:T.AnimationClip[]):Baked{
  const body=clone(source)
  body.position.set(0,0,0);body.rotation.set(0,0,0);body.scale.set(1,1,1)
  let skin:T.SkinnedMesh|undefined
  body.traverse(o=>{if(!skin&&o instanceof T.SkinnedMesh&&o.skeleton.bones.length>50)skin=o})
  if(!skin)throw Error('Matchday: no skeleton to pose')
  const skeleton=skin.skeleton,bones=skeleton.bones.length,stride=bones*16
  const bone=(name:string)=>body.getObjectByName(name)!
  const arms=['_r','_l'].map((s,i)=>({out:i?1:-1,arm:bone('upperarm'+s),elbow:bone('lowerarm'+s),hand:bone('hand'+s),palm:bone('middle_01'+s)}))
  const neck=bone('neck_01'),head=bone('head'),chest=bone('spine_03')
  const saved=[neck,head,chest,...arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.palm])].map(node=>({node,q:new T.Quaternion()}))
  const mixer=new T.AnimationMixer(body)
  const idle=T.AnimationClip.findByName(clips,'Idle'),bench=T.AnimationClip.findByName(clips,'Bench')??idle
  if(!idle)throw Error('Matchday: no idle clip')
  const walk=T.AnimationClip.findByName(clips,'Walk')??idle,run=T.AnimationClip.findByName(clips,'Run')??walk
  const data=new Float32Array(stride*poseNames.length*(poseFrames+1))
  const write=(row:number)=>{
    body.updateMatrixWorld(true)
    skeleton.update()
    data.set(skeleton.boneMatrices!,row*stride)
  }
  const nod=(angle:number)=>{
    const turn=new T.Quaternion().setFromAxisAngle(v(1,0,0),angle/2)
    rotate(neck,turn);rotate(head,turn)
  }
  // Wrist targets from each shoulder: x outwards from the body, y up, z ahead.
  // The body faces +z and its right is -x. Pole and fingers use the same axes.
  const reach=(side:number,offset:T.Vector3,pole:T.Vector3,fingers:T.Vector3)=>{
    const {out,arm,elbow,hand,palm}=arms[side]
    const target=pos(arm).add(v(out*offset.x,offset.y,offset.z))
    reachFor(arm,elbow,hand,palm,target,v(out*pole.x,pole.y,pole.z),v(out*fingers.x,fingers.y,fingers.z),1)
  }
  for(const name of poseNames){
    const seated=name==='seated'||name==='seatClap'
    const clip=seated?bench!:name==='jog'?walk:name==='run'||name==='kick'||name==='celebrate'?run:idle
    const action=mixer.clipAction(clip).play()
    for(let i=0;i<=poseFrames;i++){
      const phase=i%poseFrames/poseFrames,cycle=phase*Math.PI*2
      // The quick poses hold one moment of the idle; the plain ones play it
      // through. The kick plays once: the right leg swinging through the ball.
      const moving=name==='idle'||name==='seated'||name==='jog'||name==='run'||name==='celebrate'
      mixer.setTime(name==='kick'?(.5+.5*i/poseFrames)*clip.duration*.999:moving?phase*clip.duration:.35*clip.duration)
      body.updateMatrixWorld(true)
      for(const s of saved)s.q.copy(s.node.quaternion)
      const s=.5+.5*Math.sin(cycle),open=.5+.5*Math.cos(cycle)
      if(name==='bounce'){
        // Both fists up in a V, punching higher at the top of each hop.
        for(const side of [0,1])reach(side,v(.2,.44+.1*s,.1+.04*s),v(1,-.2,-.35),v(.15,1,.05))
        nod(-.18)
      }else if(name==='clap'){
        // Hands meet in front of the face on every beat.
        for(const side of [0,1])reach(side,v(-.16+.13*open,.1+.03*s,.36),v(.9,-.8,-.2),v(-.45,.75,.35))
        nod(-.06)
      }else if(name==='scarf'){
        // A scarf stretched overhead, swaying from side to side.
        const sway=.06*Math.sin(cycle)
        for(const side of [0,1])reach(side,v(.2+sway*arms[side].out,.5+.03*Math.sin(cycle*2+side*Math.PI),.12),v(1,-.3,-.3),v(.1,1,0))
        nod(-.2)
      }else if(name==='pump'){
        // A right fist pumped at the pitch; the left hand stays down.
        const punch=Math.pow(Math.max(0,Math.sin(cycle)),.6)
        reach(0,v(-.02,.24+.3*punch,.22+.12*punch),v(1,-.3,-.4),v(0,1,.4))
        nod(-.1)
      }else if(name==='wave'){
        // One arm high, swinging from side to side.
        reach(0,v(.08+.12*Math.sin(cycle),.5,.12),v(1,-.2,-.3),v(.1,1,.1))
        nod(-.15)
      }else if(name==='seatClap'){
        for(const side of [0,1])reach(side,v(-.17+.12*open,-.14,.34),v(.9,-.9,-.2),v(-.4,.7,.5))
      }else if(name==='kick'){
        // Arms out for balance as the leg goes through.
        const t=i/poseFrames
        for(const side of [0,1])reach(side,v(.42,-.12+.1*t,side?.12:-.08),v(0,-1,-.3),v(.6,-.2,.4))
        nod(.18)
      }else if(name==='celebrate'){
        // Both arms high while running to the corner, fists shaking.
        for(const side of [0,1])reach(side,v(.24,.5+.04*Math.sin(cycle*2+side*Math.PI),.08),v(1,-.2,-.35),v(.15,1,.05))
        nod(-.25)
      }else if(name==='dive'){
        // A keeper at full stretch: both hands past the head, palms to the ball.
        for(const side of [0,1])reach(side,v(.12,.56,.16),v(1,0,-.3),v(0,1,.3))
        nod(-.1)
      }
      write(poseRow(name)+i)
      for(const s of saved)s.node.quaternion.copy(s.q)
    }
    action.stop()
  }
  mixer.stopAllAction()
  mixer.uncacheRoot(body)
  const texture=new T.DataTexture(data,stride/4,poseNames.length*(poseFrames+1),T.RGBAFormat,T.FloatType)
  texture.needsUpdate=true
  const names=skeleton.bones.map(b=>b.name)
  return {
    texture,bones,names,
    index:name=>names.indexOf(name),
    // Joint positions in bind space, where the scans are modelled.
    bind:name=>new T.Vector3().setFromMatrixPosition(skeleton.boneInverses[names.indexOf(name)].clone().invert())
  }
}

import {MathUtils,Quaternion,Vector3,type Object3D,type AnimationAction} from 'three'
import {leg,strides} from './stride.ts'
import {firstStepPhase} from './pivot.ts'
import {stand} from './standing.ts'

const pos=(node:Object3D)=>node.getWorldPosition(new Vector3())
type Motion='Walk'|'Run'|'Idle'

// Only the controlled walker needs a live solve. The crowd uses its
// baked first-step rows and the stairs own the whole pose on a flight.
export function footfall(body:Object3D){
  const bone=(name:string)=>body.getObjectByName(name)!
  const pelvis=bone('pelvis')
  const legs=[-1,1].map(side=>{
    const joint=(name:string)=>bone(name+(side<0?'_r':'_l'))
    const thigh=joint('thigh'),calf=joint('calf'),foot=joint('foot')
    const {x,z,yaw}=stand(side),rest=new Vector3(x,.073,z)
    // The toes point out as in the idle clip, or the shoe twists when it takes over.
    const parent=foot.parent!.getWorldQuaternion(new Quaternion())
    const flat=parent.clone().invert().multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw)).multiply(parent).multiply(foot.quaternion)
    return {thigh,calf,foot,rest,cuff:calf.worldToLocal(pos(foot)),flat,
      anchor:new Vector3(),rotation:new Quaternion()}
  })
  const saved=[pelvis,...legs.flatMap(l=>[l.thigh,l.calf,l.foot])].map(node=>({node,p:new Vector3(),q:new Quaternion()}))
  let applied=false,last:Motion='Idle',starting=false,finishing=false,elapsed=0,first=0
  const direction=new Vector3()
  let support=0,releaseAt=.205
  const remember=()=>{
    for(const l of legs){
      l.anchor.copy(pos(l.foot))
      l.rotation.copy(l.foot.quaternion)
    }
  }
  function restore(){
    if(!applied)return
    for(const {node,p,q} of saved){node.position.copy(p);node.quaternion.copy(q)}
    applied=false
  }
  function reset(){
    restore()
    starting=finishing=false
    last='Idle'
  }
  function prepare(motion:Motion,walk:AnimationAction,dx:number,dz:number,level:boolean){
    // The saved world positions belong to the frame just displayed.
    // Sample them before restoring the mixer or advancing the root.
    if(!level||motion==='Run')starting=finishing=false
    else if(last==='Idle'&&motion==='Walk'){
      const facing=direction.set(0,0,1).applyQuaternion(body.quaternion)
      starting=facing.x*dx+facing.z*dz>.9*Math.hypot(dx,dz)
      if(starting){
        remember()
        // A new keypress may interrupt the last step. Match the foot
        // still on the pavement, including a left-foot lead.
        support=finishing&&legs[0].anchor.y>legs[1].anchor.y+.004?1:0
        const length=strides[0].length
        const ahead=legs[support].anchor.clone().sub(body.position).dot(facing)
        const phase=firstStepPhase(length)-(finishing?(ahead+.03)/length:0)
        releaseAt=finishing?MathUtils.clamp(.235+ahead,.06,.52):.205
        walk.time=walk.getClip().duration*(.5*support+MathUtils.clamp(phase,.04,.413))
        elapsed=0
      }
      finishing=false
    }else if(last==='Walk'&&motion==='Idle'){
      remember()
      starting=false
      finishing=true
      first=Number(legs[1].anchor.y>legs[0].anchor.y)
      elapsed=0
    }
    last=motion
    restore()
  }
  function apply(dt:number,dx:number,dz:number){
    if(!starting&&!finishing)return
    elapsed+=starting?Math.hypot(dx,dz):dt
    if(starting&&elapsed>=.74||finishing&&elapsed>=.42){
      starting=finishing=false
      return
    }
    const facing=new Vector3(0,0,1).applyQuaternion(body.quaternion)
    if(starting&&direction.dot(facing)<.84){starting=false;return}
    for(const {node,p,q} of saved){p.copy(node.position);q.copy(node.quaternion)}
    applied=true
    const targets=legs.map(({foot,anchor,rest,flat,rotation},i)=>{
      if(starting){
        const target=pos(foot)
        if(i===support){
          // Release the heel on toe-off. Move to the narrower walking
          // lane only after the support leg is swinging through.
          const forward=target.clone().sub(anchor).dot(facing)
          const release=MathUtils.smoothstep(elapsed,releaseAt,releaseAt+.138)
          foot.quaternion.slerp(flat,1-release)
          const held=anchor.clone().addScaledVector(facing,forward*release)
          held.y=MathUtils.lerp(body.position.y+.073,target.y,release)
          return held.lerp(target,MathUtils.smoothstep(elapsed,releaseAt+.11,Math.min(.74,releaseAt+.39)))
        }
        const progress=MathUtils.smoothstep(elapsed,0,.22)
        foot.quaternion.slerp(rotation,1-progress)
        return anchor.clone().lerp(target,progress)
      }
      const t=MathUtils.clamp((elapsed-(first===i?0:.21))/.21,0,1)
      const weight=MathUtils.smoothstep(t,0,1)
      const goal=body.localToWorld(rest.clone())
      const lift=Math.min(.056,.21*goal.distanceTo(anchor))
      foot.quaternion.copy(rotation).slerp(flat,weight)
      goal.lerpVectors(anchor,goal,weight)
      goal.y+=lift*Math.sin(t*Math.PI)**2
      return goal
    })
    const hips=pos(pelvis)
    // A long last stride can leave a shoe beyond the reach of the
    // straightened leg. Keep the knee bent until the other foot lands.
    hips.y+=Math.min(0,...legs.map(({thigh},i)=>{
      const hip=pos(thigh),p=targets[i],lateral=(hip.x-p.x)**2+(hip.z-p.z)**2
      return p.y+Math.sqrt(Math.max(0,.848**2-lateral))-hip.y
    }))
    pelvis.position.copy(pelvis.parent!.worldToLocal(hips))
    for(const [i,l] of legs.entries())leg(l.thigh,l.calf,l.foot,targets[i],l.cuff,facing)
  }
  return {prepare,apply,reset}
}

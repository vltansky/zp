import {MathUtils,Object3D,Quaternion,Vector3} from 'three'
import {aim,leg,rotate} from './stride.ts'
import type {Walkway} from './underpass.ts'

export type Run=NonNullable<ReturnType<Walkway['run']>>
const pos=(o:Object3D)=>o.getWorldPosition(new Vector3())

// Capture the ankle sockets before the mixer binds. The shoe controls
// are independent of the shanks even when the player faces downhill.
export function stairPose(body:Object3D){
  const bone=(name:string)=>body.getObjectByName(name)!
  const pelvis=bone('pelvis'),spine=bone('spine_01'),neck=bone('neck_01')
  const legs=[1,-1].map(side=>{
    const joint=(name:string)=>bone(name+(side===1?'_l':'_r'))
    const foot=joint('foot'),calf=joint('calf'),thigh=joint('thigh')
    return {side,foot,thigh,calf,arm:joint('upperarm'),elbow:joint('lowerarm'),hand:joint('hand'),cuff:calf.worldToLocal(pos(foot)),flat:foot.quaternion.clone()}
  })
  const saved=[pelvis,spine,neck,...legs.flatMap(l=>[l.thigh,l.calf,l.foot,l.arm,l.elbow])].map(node=>({node,q:new Quaternion(),p:new Vector3()}))
  let applied=false
  function restore(){
    // Restore even on the first flat frame. AnimationMixer skips writes
    // to constant channels and would otherwise preserve the last bent knee.
    if(!applied)return
    for(const {node,q,p} of saved){node.quaternion.copy(q);node.position.copy(p)}
    applied=false
  }
  function fit({f,u,start}:Run,moving=1,skip=1){
    // Land on tread centres whatever the step length.
    const step=f.tread*skip,shift=(skip-1)/2
    for(const {node,p,q} of saved){p.copy(node.position);q.copy(node.quaternion)}
    applied=true
    const facing=new Vector3(0,0,1).applyQuaternion(body.quaternion)
    const axis=new Vector3(Math.cos(f.angle),0,Math.sin(f.angle))
    const forward=facing.dot(axis)
    const weight=MathUtils.smoothstep(Math.min(u,f.span-u),-.47,.083)
    const targets=legs.map(({side,foot,flat})=>{
      // An even/odd pair alternates support. Reverse the same trajectory
      // on descent, with clearance at the upper lip before lowering.
      const phase=((u/f.tread+shift)/skip-.5-(side<0?1:0))/2
      const t=2*(phase-Math.floor(phase))
      const swing=MathUtils.smoothstep(t,.45,1.55)
      const advance=2*swing-t
      const rest=Math.max(.5,Math.min(f.count-.5,(Math.floor((u/f.tread+shift)/skip)+.5)*skip-shift))
      const at=MathUtils.lerp(rest*f.tread,u+advance*step,moving)
      const target=new Vector3(side*.101,0,-.066).applyQuaternion(body.quaternion).add(body.position)
      target.addScaledVector(axis,(at-u)*Math.abs(forward))
      const h=f.level(start+Math.max(0,Math.min(f.span,at)))
      const lift=.178*Math.sin(Math.PI*swing)**.71*moving
      target.y=h+.074+lift
      foot.quaternion.slerp(flat,weight)
      return pos(foot).lerp(target,weight)
    })
    // The mixer keeps time in seconds but the stair phase comes from
    // position. Counter the actual leading leg, even after an abrupt stop.
    const right=new Vector3(facing.z,0,-facing.x)
    const slope=forward>0?.134:.048
    rotate(spine,new Quaternion().setFromAxisAngle(right,slope*weight))
    rotate(neck,new Quaternion().setFromAxisAngle(right,(forward>0?-.032:.123)*weight))
    const lead=targets[0].clone().sub(targets[1]).dot(facing)/step
    for(const {side,arm,elbow,hand} of legs){
      const reach=-.082*side*lead
      const upper=right.clone().multiplyScalar(side*.061).addScaledVector(facing,reach-.063)
      const lower=right.clone().multiplyScalar(-side*.018).addScaledVector(facing,.114+reach*.84)
      const aimArm=(bone:Object3D,tip:Object3D,to:Vector3)=>{
        const from=pos(tip).sub(pos(bone))
        aim(bone,from,from.clone().lerp(to,weight*moving))
      }
      upper.y=-.25;lower.y=-.236
      aimArm(arm,elbow,upper)
      aimArm(elbow,hand,lower)
    }
    const hips=pos(pelvis)
    const lower=Math.min(0,...targets.map((p,i)=>{
      const hip=pos(legs[i].thigh),horizontal=(hip.x-p.x)**2+(hip.z-p.z)**2
      return p.y+Math.sqrt(Math.max(0,.848**2-horizontal))-hip.y
    }))
    hips.y+=lower
    pelvis.position.copy(pelvis.parent!.worldToLocal(hips))
    for(const [i,{thigh,calf,foot,cuff}] of legs.entries())leg(thigh,calf,foot,targets[i],cuff,facing)
  }
  return {fit,restore}
}

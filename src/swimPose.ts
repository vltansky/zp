import * as T from 'three'
import {aim,rotate} from './stride.ts'
import type {Stroke} from './swimming.ts'

// Poses the walking rig in the water: treading, breaststroke and front crawl
// from one cycle. Limbs are aimed in the upright body, where up is ahead of
// the swimmer and forward is down, then the whole body is laid on the water.
const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())
const pulse=(t:number,a:number,b:number)=>t<=a||t>=b?0:Math.sin((t-a)/(b-a)*Math.PI)**2
const {sin,cos,abs,PI}=Math
// The shoulder line, which stays at the surface.
const shoulders=1.42,level=.09
const across=new T.Vector3(1,0,0),along=new T.Vector3(0,1,0)

type Dir=[number,number,number]
const mix=(a:Dir,b:Dir,t:number):Dir=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
const mix3=(tread:Dir,breast:Dir,crawl:Dir,lean:number,fast:number)=>mix(tread,mix(breast,crawl,fast),lean)

export function swimPose(body:T.Object3D){
  const bone=(name:string)=>body.getObjectByName(name)!
  const neck=bone('neck_01'),head=bone('head'),spine=bone('spine_01')
  const limbs=[1,-1].map(side=>{
    const joint=(name:string)=>bone(name+(side===1?'_l':'_r'))
    return {side,arm:joint('upperarm'),elbow:joint('lowerarm'),hand:joint('hand'),knuckle:joint('middle_01'),
      thigh:joint('thigh'),calf:joint('calf'),foot:joint('foot')}
  })
  const saved=[neck,head,spine,...limbs.flatMap(l=>[l.arm,l.elbow,l.hand,l.thigh,l.calf,l.foot])]
    .map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}))
  const turn=new T.Quaternion(),roll=new T.Quaternion(),lay=new T.Quaternion(),offset=new T.Vector3(),want=new T.Vector3()
  let applied=false,yaw=0
  const bend=(o:T.Object3D,angle:number)=>rotate(o,turn.setFromAxisAngle(across,angle).clone())
  return {
    restore(){
      if(!applied)return
      applied=false
      for(const {node,q,p} of saved){node.quaternion.copy(q);node.position.copy(p)}
      body.rotation.set(0,yaw,0)
    },
    // Call after the mixer. (x, surface, z) is the water above the swimmer.
    apply(s:Stroke,x:number,surface:number,z:number,standing:number,facing:number){
      if(s.deep<=0)return
      applied=true;yaw=facing
      for(const {node,q,p} of saved){q.copy(node.quaternion);p.copy(node.position)}
      body.position.set(0,0,0);body.quaternion.identity();body.updateMatrixWorld(true)
      const t=s.phase%1,{lean,fast,deep}=s,flat=lean*(1-fast)
      // The chest rides higher than the hips, so a level reach leans to the front.
      // Breaststroke: reach, sweep out, gather under the chin, frog kick.
      const out=pulse(t,.02,.42),gather=pulse(t,.28,.66),draw=pulse(t,.3,.68),kick=pulse(t,.56,.86)
      const tick=s.phase*PI*2
      bend(spine,lean*(-.06-.16*gather*(1-fast)))
      bend(neck,lean*(-.5+.1*fast));bend(head,lean*(-.62+.42*fast-.18*gather*(1-fast)))
      for(const {side,arm,elbow,hand,knuckle,thigh,calf,foot} of limbs){
        const scull=sin(tick*1.5+(side<0?.4:0)),a=tick+(side<0?PI:0),pull=sin(a)
        // Crawl: down and back through the water, over it with a high elbow.
        const lift=pull<0?1.75*abs(pull)**.8:.55*pull
        const upper=mix3([side*.75,-.5,.42],
          mix(mix([side*.13,1,.46],[side*.95,.42,.52],out),[side*.42,-.22,.86],gather),
          [side*(.2+.24*Math.max(0,-pull)),cos(a),pull],lean,fast)
        const fore=mix3([side*(.35+.5*scull),-.1+.12*scull,.8],
          mix(mix([side*.02,1,.5],[side*.62,.45,.74],out),[-side*.42,.72,.4],gather),
          [side*.12,cos(a+lift),sin(a+lift)],lean,fast)
        const point=(joint:T.Object3D,tip:T.Object3D,dir:Dir)=>{
          const from=pos(tip).sub(pos(joint)).normalize()
          aim(joint,from,want.set(...dir).normalize().multiplyScalar(deep).addScaledVector(from,1-deep).clone())
        }
        point(arm,elbow,upper);point(elbow,hand,fore);point(hand,knuckle,fore)
        // Flutter kick three beats to a pull, egg beater when treading.
        const beat=sin(tick*3+(side<0?PI:0)),pedal=tick*1.4+(side<0?PI:0)
        const upperLeg=mix3([side*.3,-.9,.42+.16*sin(pedal)],
          mix(mix([side*.04,-1,-.02],[side*.42,-.72,.52],draw),[side*.4,-.92,.06],kick*(1-draw)),
          [side*.05,-1,.16*beat],lean,fast)
        const shin=mix3([side*.18*cos(pedal),-.92,-.3+.3*cos(pedal)],
          mix(mix([side*.03,-1,-.05],[side*.22,-.32,-.92],draw),[side*.5,-.86,-.1],kick*(1-draw)),
          [side*.03,-1,-.14+.2*sin(tick*3+(side<0?PI:0)-.9)],lean,fast)
        const leg=pos(foot).sub(pos(calf)),length=leg.length()
        const from=pos(calf).sub(pos(thigh)).normalize()
        const q=aim(thigh,from,want.set(...upperLeg).normalize().multiplyScalar(deep).addScaledVector(from,1-deep).clone())
        leg.applyQuaternion(q).normalize()
        const to=want.set(...shin).normalize().multiplyScalar(deep).addScaledVector(leg,1-deep).normalize().clone()
        aim(calf,leg.clone(),to.clone())
        // The shoes are separate controls: carry them along and point the toes.
        foot.position.copy(foot.parent!.worldToLocal(pos(calf).addScaledVector(to,length)))
        const toes=deep*(.35+.75*lean*(1-(1-fast)*draw))
        rotate(foot,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,-1,0),to))
        bend(foot,toes)
      }
      const heave=flat*(.07*gather-.05*out)+.018*sin(tick*1.1)
      const angle=lean*(1.24+.2*fast-.34*gather*(1-fast))+.1*(1-lean)*deep
      roll.setFromAxisAngle(along,-.42*fast*lean*sin(tick))
      lay.setFromAxisAngle(across,angle)
      body.quaternion.setFromAxisAngle(along,facing).multiply(lay).multiply(roll)
      offset.set(0,shoulders,0).applyQuaternion(body.quaternion)
      // Wading keeps the feet on the bottom.
      const high=surface-level+.11*lean+heave-offset.y
      body.position.set(x-offset.x*deep,T.MathUtils.lerp(standing,high,deep),z-offset.z*deep)
      if(deep<1)body.position.y=Math.min(body.position.y,Math.max(standing,high))
      body.updateMatrixWorld(true)
    }
  }
}

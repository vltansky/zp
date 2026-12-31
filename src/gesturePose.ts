import * as T from 'three'
import {aim,rotate} from './stride.ts'
import type {Move} from './gesture.ts'

// Poses the walking rig for a wave and for a hopak, the dance of the Cossacks:
// squat kicks with folded arms, then a turn with the arms up. The steps are
// simplified and are not copied from a particular dancer or recording.
type Dir=[number,number,number]
const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())
const mix=(a:Dir,b:Dir,t:number):Dir=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
const {sin,PI,floor,abs,min,max}=Math
const across=new T.Vector3(1,0,0)
const beat=.46,kicks=10,loop=16

export function gesturePose(body:T.Object3D){
  const bone=(name:string)=>body.getObjectByName(name)!
  const spine=bone('spine_01'),neck=bone('neck_01')
  const limbs=[1,-1].map(side=>{
    const joint=(name:string)=>bone(name+(side===1?'_l':'_r'))
    return {side,arm:joint('upperarm'),elbow:joint('lowerarm'),hand:joint('hand'),knuckle:joint('middle_01'),
      thigh:joint('thigh'),calf:joint('calf'),foot:joint('foot')}
  })
  const saved=[spine,neck,...limbs.flatMap(l=>[l.arm,l.elbow,l.hand,l.thigh,l.calf,l.foot])]
    .map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}))
  const at=new T.Vector3(),facing=new T.Quaternion(),turn=new T.Quaternion(),want=new T.Vector3()
  let applied=false,last:Move|undefined,weight=0,time=0
  const bend=(o:T.Object3D,angle:number)=>rotate(o,turn.setFromAxisAngle(across,angle).clone())
  function point(joint:T.Object3D,tip:T.Object3D,dir:Dir,k:number){
    const from=pos(tip).sub(pos(joint)).normalize()
    return aim(joint,from,want.set(...dir).normalize().multiplyScalar(k).addScaledVector(from,1-k).clone())
  }
  function wave(k:number){
    // The left arm: the right one may hold a sparkler, a snowball or a cigarette.
    const {arm,elbow,hand,knuckle}=limbs[0],swing=sin(time*9)
    point(arm,elbow,[.8,.3,.32],k)
    point(elbow,hand,[.22+.36*swing,1,.12],k)
    point(hand,knuckle,[.1+.5*swing,1,.1],k)
  }
  function dance(k:number){
    const step=time/beat%loop,n=floor(step),u=step-n
    // 1 in the squat, 0 upright for the turn. Half a beat to change.
    const low=n<kicks?min(1,step*2):max(0,1-(step-kicks)*2)
    const kick=n<kicks?sin(PI*u)**.8:0,bounce=abs(sin(PI*u))
    const floorLine=limbs.map(l=>pos(l.foot).y)
    bend(spine,k*low*.2);bend(neck,-k*low*.16)
    let sole=Infinity
    for(const [i,{side,arm,elbow,hand,knuckle,thigh,calf,foot}] of limbs.entries()){
      const e=low*(n%2===i?kick:0),tap=n%2===i?bounce:0
      const squat:Dir=[side*.42,-.18-.3*kick,.86],shin:Dir=[side*.02,-1,-.62+.2*kick]
      const upperLeg=mix([side*.1,-1,.05+.5*tap],mix(squat,[side*.24,-.1,1],e),low)
      const lowerLeg=mix([side*.03,-1,-.06-.75*tap],mix(shin,[side*.16,-.08,1],e),low)
      const leg=pos(foot).sub(pos(calf)),length=leg.length()
      leg.applyQuaternion(point(thigh,calf,upperLeg,k)).normalize()
      const to=want.set(...lowerLeg).normalize().multiplyScalar(k).addScaledVector(leg,1-k).normalize().clone()
      aim(calf,leg.clone(),to.clone())
      // The shoes are separate controls: carry them along, soles down, heel first in a kick.
      foot.position.copy(foot.parent!.worldToLocal(pos(calf).addScaledVector(to,length)))
      bend(foot,-k*(.75*e-.35*tap*(1-low)))
      sole=min(sole,pos(foot).y-floorLine[i])
      // Folded in front of the chest, then up and open.
      const open=1-low
      point(arm,elbow,mix([side*.42,-.5,.76],[side*.9,.42+.08*sin(step*PI),.12],open),k)
      point(elbow,hand,mix([-side*.95,.12+(side>0?.1:-.04),.22],[side*.42,1,.1],open),k)
      point(hand,knuckle,mix([-side*1,.05,.05],[side*.3,1,.05],open),k)
    }
    // Stand on the lower foot, with a small spring in every beat.
    const turned=n<kicks?0:T.MathUtils.smootherstep((step-kicks)/(loop-kicks),0,1)*2*PI
    return {rise:-sole+k*.045*bounce,turned}
  }
  return {
    get active(){return weight>0},
    restore(){
      if(!applied)return
      applied=false
      for(const {node,q,p} of saved){node.quaternion.copy(q);node.position.copy(p)}
      body.position.copy(at);body.quaternion.copy(facing)
    },
    // Call after the mixer, once the body stands where it belongs.
    apply(move:Move|undefined,dt:number){
      // Finish one before starting the other.
      if(move&&move!==last&&weight<=0){last=move;time=0}
      weight=T.MathUtils.clamp(weight+(move===last&&move?dt:-dt)/.28,0,1)
      if(!weight||!last){last=move;return}
      time+=dt
      applied=true
      at.copy(body.position);facing.copy(body.quaternion)
      for(const {node,q,p} of saved){q.copy(node.quaternion);p.copy(node.position)}
      body.position.set(0,0,0);body.quaternion.identity();body.updateMatrixWorld(true)
      const k=weight*weight*(3-2*weight)
      let rise=0,turned=0
      if(last==='wave')wave(k)
      else ({rise,turned}=dance(k))
      body.position.copy(at);body.position.y+=rise
      body.quaternion.copy(facing)
      if(turned)body.quaternion.multiply(turn.setFromAxisAngle(body.up,turned))
      body.updateMatrixWorld(true)
    }
  }
}

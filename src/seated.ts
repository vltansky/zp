import {fingers} from './cafeHands.ts'
import {cushion} from './cafeTable.ts'
import * as T from 'three'
import {aim,rotate} from './stride.ts'
import {seatedEye,type cafeDrink} from './cafeDrink.ts'
import parts from '../data/pedestrians.json' with {type:'json'}

type Skin=T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>
type Seat='driver'|'left'|'right'|'forward'
export type Riders=Record<Seat,T.BufferGeometry>
const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())

function sit(body:T.Object3D,seat:Seat){
  const bone=(name:string)=>body.getObjectByName(name)!
  const driver=seat==='driver'
  const head=bone('head'),neck=bone('neck_01')
  const yaw=driver?0:seat==='left'?.54:seat==='right'?-.36:-.09
  neck.rotateY(yaw*.4)
  head.rotateY(yaw*.6)
  head.rotateX(seat==='right'?.23:.04)
  for(const side of [-1,1]){
    const joint=(k:string)=>bone(k+(side===1?'_l':'_r'))
    const arm=joint('upperarm'),elbow=joint('lowerarm'),hand=joint('hand')
    const thigh=joint('thigh'),calf=joint('calf'),foot=joint('foot')
    const leg=pos(foot).sub(pos(calf))
    const q=aim(thigh,pos(calf).sub(pos(thigh)),new T.Vector3(.012*side,-.048,.418))
    const shin=new T.Vector3(.006*side,-.432,.059)
    aim(calf,leg.applyQuaternion(q),shin.clone())
    foot.position.copy(foot.parent!.worldToLocal(pos(calf).add(shin)))
    // The wheel is about 34 cm in front of the driver's hip. Passengers
    // keep their hands lower, just above the lap.
    aim(arm,pos(elbow).sub(pos(arm)),new T.Vector3(.024*side,-.245,driver?.042:.028))
    aim(elbow,pos(hand).sub(pos(elbow)),new T.Vector3(-.085*side,driver?.105:-.091,.228))
    aim(hand,pos(joint('middle_01')).sub(pos(hand)),new T.Vector3(-side*.02,driver?.018:-.03,.112))
  }
  body.updateMatrixWorld(true)
}

function faceColors(skins:Skin[]){
  const map=skins.find(o=>o.material.name.endsWith('.body'))?.material.map
  if(!map)return
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')!
  ctx.drawImage(map.image as CanvasImageSource,0,0,512,512)
  return ctx.getImageData(0,0,512,512).data
}

// Reuse the reduced topology and sample the GLB skin once. No per-seat
// animation mixers, texture bindings or additional downloaded assets.
function freeze(skins:Skin[],seat:Seat,pixels?:Uint8ClampedArray){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],fabric:number[]=[]
  const p=new T.Vector3(),color=new T.Color()
  for(const o of skins){
    const name=o.material.name
    const part=parts.find(v=>v.name===name)
    if(!part)continue
    const skin=name.endsWith('.body'),eyes=name.endsWith('low-poly')
    const mesh=o.geometry,uv=mesh.attributes.uv
    // The coarse skin collapses eyes and fingers. Only clothing and shoes
    // use the distant topology at the close, street-facing windows.
    const index=part.lod[skin||eyes||name.endsWith('eyebrow001')?0:1]??mesh.index!.array
    const remap=new Map<number,number>()
    const cloth=name.endsWith('top')?0xf8f8f8:name.endsWith('bottom')?0x393c43:
      name.endsWith('short01')?(seat==='right'?0x857463:seat==='forward'?0x171d23:0x322827):0x272527
    for(const v of index){
      let id=remap.get(v)
      if(id===undefined){
        id=positions.length/3
        remap.set(v,id)
        o.applyBoneTransform(v,p.fromBufferAttribute(mesh.attributes.position,v))
        const head=T.MathUtils.smoothstep(p.y,1.45,1.56)
        const width=seat==='right'?.89+.14*head:seat==='left'?1.07-.13*head:1
        // The jacket covers the shoulder. Pull the skin under its lower
        // detail seam so fragments do not alternate at grazing angles.
        const shoulder=skin&&p.y>1.28&&p.y<1.448
        const rise=seat==='forward'&&name.endsWith('short01')?.02*T.MathUtils.smoothstep(p.y,1.592,1.67):0
        positions.push(p.z,p.y-.92+rise-(shoulder?.039:0),-p.x*width*(shoulder?.82:1))
        fabric.push(Number(name.endsWith('top')))
        if(skin&&pixels){
          const x=Math.floor(uv.getX(v)*512)&511,y=Math.floor(uv.getY(v)*512)&511
          const k=(y*512+x)*4
          color.setRGB(pixels[k]/255,pixels[k+1]/255,pixels[k+2]/255,T.SRGBColorSpace)
        }else color.setHex(skin?0xb58a6a:cloth)
        color.multiplyScalar(.42+.56*T.MathUtils.smoothstep(p.y,.95,1.8))
        colors.push(color.r,color.g,color.b)
      }
      indices.push(id)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('fabric',new T.Float32BufferAttribute(fabric,1))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function seatedModels(body:T.Group,clips:T.AnimationClip[]):Riders{
  const skins:Skin[]=[]
  body.traverse(o=>{if(o instanceof T.SkinnedMesh)skins.push(o as Skin)})
  const mixer=new T.AnimationMixer(body),pixels=faceColors(skins)
  const clip=T.AnimationClip.findByName(clips,'Idle')
  if(!clip)throw new Error('Missing Idle clip for seated models')
  const idle=mixer.clipAction(clip)
  function bake(seat:Seat){
    idle.play()
    mixer.setTime(1.5)
    sit(body,seat)
    const g=freeze(skins,seat,pixels)
    // Release the clip after each pose. The walking player and crowd both
    // bind to this armature later and must see the untouched bind pose.
    mixer.stopAllAction()
    return g
  }
  const riders={driver:bake('driver'),left:bake('left'),right:bake('right'),forward:bake('forward')}
  mixer.uncacheRoot(body)
  body.updateMatrixWorld(true)
  return riders
}

// The wrist and extended palm form the second link. Solve in world space
// so the same handle target works on both the guest and the local rig.
function reach(arm:T.Object3D,elbow:T.Object3D,hand:T.Object3D,knuckle:T.Object3D,
  target:T.Vector3,pole:T.Vector3,firstPerson:boolean){
  const shoulder=pos(arm),axis=target.clone().sub(shoulder)
  const length=shoulder.distanceTo(pos(elbow)),lower=pos(elbow).distanceTo(pos(hand))+.09
  // A diagonal toast can pass the fixed lens's shoulder reach. Slide the
  // elbow continuously along its pole to preserve palm contact in that view.
  const upper=firstPerson?Math.max(length,axis.length()-lower+.065):length
  const d=T.MathUtils.clamp(axis.length(),Math.abs(lower-upper)+.001,lower+upper-.001)
  axis.normalize()
  const along=(upper*upper+d*d-lower*lower)/(2*d)
  const bend=pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  const offset=bend.multiplyScalar(Math.sqrt(Math.max(0,upper*upper-along*along))).addScaledVector(axis,along)
  aim(arm,pos(elbow).sub(shoulder),offset.clone())
  if(upper>length)elbow.position.copy(arm.worldToLocal(shoulder.add(offset)))
  const forearm=target.clone().sub(pos(elbow))
  aim(elbow,pos(hand).sub(pos(elbow)),forearm.clone())
  aim(hand,pos(knuckle).sub(pos(hand)),forearm)
}

export function seatPose(body:T.Object3D){
  const bone=(name:string)=>body.getObjectByName(name)!
  const spine=bone('spine_01'),head=bone('head')
  const gripPose=fingers(body),restPose=fingers(body,'_l')
  const bones=[head,bone('neck_01'),spine,...gripPose.bones,...restPose.bones]
  for(const side of ['_l','_r'])for(const k of ['upperarm','lowerarm','hand','thigh','calf','foot'])bones.push(bone(k+side))
  const saved=bones.map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}))
  const arm=bone('upperarm_r'),elbow=bone('lowerarm_r'),hand=bone('hand_r'),knuckle=bone('middle_01_r')
  const left=bone('upperarm_l'),joint=bone('lowerarm_l'),wrist=bone('hand_l')
  const at=new T.Vector3(),turn=new T.Euler()
  let applied=false,weight=0
  return {
    // Restore before the mixer, which skips writes to constant channels.
    restore(){
      if(!applied)return
      for(const {node,q,p} of saved){node.quaternion.copy(q);node.position.copy(p)}
      applied=false
    },
    apply(dt:number,drink?:ReturnType<typeof cafeDrink>,firstPerson=false,swing=false){
      const seat=drink?.seat
      weight=T.MathUtils.clamp(weight+(seat||swing?dt:-dt)/.28,0,1)
      if(!weight||!body.visible&&!firstPerson)return
      const blend=T.MathUtils.smoothstep(weight,0,1)
      for(const {node,q,p} of saved){q.copy(node.quaternion);p.copy(node.position)}
      applied=true
      // Walker writes yaw alone. A quaternion round trip can introduce π
      // on both other axes and flip the next frame at east-facing seats.
      at.copy(body.position);turn.copy(body.rotation)
      body.position.set(0,0,0);body.quaternion.identity()
      body.updateMatrixWorld(true)
      sit(body,'forward')
      body.position.copy(at);body.rotation.copy(turn)
      body.position.y=T.MathUtils.lerp(at.y,(seat?.y??at.y+cushion)+seatedEye-1.58,blend)
      if(seat&&drink){
        const forward=new T.Vector3(Math.sin(seat.yaw),0,-Math.cos(seat.yaw))
        const right=new T.Vector3(-forward.z,0,forward.x)
        const lean=forward.clone().multiplyScalar(firstPerson?.08:.36-.18*drink.raise)
        if(drink.toastLift&&!firstPerson){
          const across=drink.group.position.clone().sub(pos(arm))
          across.y=0
          lean.lerp(across.normalize().multiplyScalar(.67),drink.toastLift)
        }
        const up=new T.Vector3(0,1,0)
        rotate(spine,new T.Quaternion().setFromUnitVectors(up,lean.add(up).normalize()))
        // Put the open cuffs behind the seated lens. Only the view arms
        // use these anchors. restore() resets both shoulders before mixing.
        if(firstPerson){
          for(const shoulder of [arm,left]){
            const anchor=pos(shoulder).addScaledVector(forward,-.17).addScaledVector(up,-.15)
            shoulder.position.copy(shoulder.parent!.worldToLocal(anchor))
          }
        }
        // Rest the free elbow just above the near edge, keeping the sleeve
        // out of the tabletop. The idle clip still supplies the shoulder.
        const shoulder=pos(left),upper=pos(joint).sub(shoulder)
        const drop=T.MathUtils.clamp(shoulder.y-seat.cup[1]-.037,0,upper.length()-.001)
        const reachAcross=Math.sqrt(upper.lengthSq()-drop*drop)
        aim(left,upper,forward.clone().multiplyScalar(reachAcross).addScaledVector(up,-drop))
        // A plate of cake takes the place in front: the arm lies beside it.
        const aside=drink.cake.group.visible?-.5:0
        aim(joint,pos(wrist).sub(pos(joint)),forward.clone().addScaledVector(right,.1+aside).addScaledVector(up,-.016))
        aim(wrist,pos(bone('middle_01_l')).sub(pos(wrist)),forward.clone().addScaledVector(right,.06+aside*.7).addScaledVector(up,-.05))
        restPose.rest(aside?forward.clone().addScaledVector(right,aside*.6).normalize():forward,right)
        if(!firstPerson){
          const nod=drink.raise*(1-drink.toastLift)
          // Fade out the idle clip's sideways glance before rim contact.
          // Sam's bind-pose lower lip is at (0,1.577,.158), expressed
          // here relative to the head pivot and its -0.076 rad bind pitch.
          const gaze=body.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.17-.18*(1-drink.level)))
          const facing=head.getWorldQuaternion(new T.Quaternion())
          const look=facing.clone().slerp(gaze,nod)
          rotate(head,look.clone().multiply(facing.invert()))
          drink.atFace(new T.Vector3(0,-.043,.105).applyQuaternion(look).add(pos(head)))
        }
        const grip=drink.grip.clone().applyQuaternion(drink.group.quaternion)
        // The palm lies against the outside of the handle and the fingers
        // reach through it. A palm on the handle itself would swallow it.
        grip.add(new T.Vector3(.016,0,0).applyQuaternion(drink.group.quaternion))
        const target=drink.group.position.clone().add(grip)
        reach(arm,elbow,hand,knuckle,target,right.multiplyScalar(.5+drink.toastLift*.88).sub(up),firstPerson)
        gripPose.close(drink.group.quaternion,drink.group.position,drink.radius)
        // Keep the drink a scene sibling so cloning the avatar never copies
        // its glass. The palm socket on hand_r drives the handle during sips.
        if(!firstPerson&&drink.raise&&!drink.toastLift){
          const palm=pos(hand)
          palm.addScaledVector(pos(knuckle).sub(palm).normalize(),.09)
          drink.group.position.copy(palm).sub(grip)
        }
      }
      if(blend<1)for(const {node,q,p} of saved){
        node.quaternion.slerp(q,1-blend)
        node.position.lerp(p,1-blend)
      }
      body.updateMatrixWorld(true)
    }
  }
}

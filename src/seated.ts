import * as T from 'three'
import {aim} from './stride.ts'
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

// The live player at a terrace table: the same forward-passenger pose,
// solved with the body at the origin and then carried to the chair. The
// right forearm rises with the glass. Bones are restored before the next
// mixer update, which skips writes to constant channels.
export function seatPose(body:T.Object3D){
  const bones:T.Object3D[]=[]
  for(const name of ['head','neck_01'])bones.push(body.getObjectByName(name)!)
  for(const side of ['_l','_r'])for(const k of ['upperarm','lowerarm','hand','thigh','calf','foot'])bones.push(body.getObjectByName(k+side)!)
  const saved=bones.map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}))
  const arm=body.getObjectByName('upperarm_r')!,elbow=body.getObjectByName('lowerarm_r')!,hand=body.getObjectByName('hand_r')!
  const at=new T.Vector3(),turn=new T.Quaternion()
  let applied=false
  return {
    restore(){
      if(!applied)return
      for(const {node,q,p} of saved){node.quaternion.copy(q);node.position.copy(p)}
      applied=false
    },
    apply(lift:number){
      for(const {node,q,p} of saved){q.copy(node.quaternion);p.copy(node.position)}
      applied=true
      at.copy(body.position);turn.copy(body.quaternion)
      body.position.set(0,0,0);body.quaternion.identity()
      body.updateMatrixWorld(true)
      sit(body,'forward')
      if(lift>0){
        // Upper arm forward and down to the side, forearm up to the chin.
        aim(arm,pos(elbow).sub(pos(arm)),pos(elbow).sub(pos(arm)).lerp(new T.Vector3(-.06,-.16,.16),lift))
        aim(elbow,pos(hand).sub(pos(elbow)),pos(hand).sub(pos(elbow)).lerp(new T.Vector3(.12,.13,.17),lift))
      }
      body.position.copy(at);body.quaternion.copy(turn)
      body.updateMatrixWorld(true)
    }
  }
}

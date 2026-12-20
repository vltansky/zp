import * as T from 'three'
import {aim,rotate} from './stride.ts'

const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())

// The view and photo model share one skeleton. Only the triangle list is
// private, so hiding the head near the lens never cuts the remote avatar.
export function seatedArms(body:T.Group){
  const arms=new T.Group()
  arms.name='Seated arms'
  arms.visible=false
  body.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh)||!/(\.body|top)$/.test(o.material.name))return
    const src=o.geometry,indices=src.index!.array,selected:number[]=[]
    const {skinIndex,skinWeight}=src.attributes
    const side=o.skeleton.bones.map((b:T.Bone)=>/^(upperarm|lowerarm|hand|index|middle|thumb|ring|pinky)/.test(b.name))
    const shirt=o.material.name.endsWith('top')
    const arm=(v:number)=>shirt?Math.abs(src.attributes.position.getX(v))>.172:side[skinIndex.getX(v)]||side[skinIndex.getY(v)]&&skinWeight.getY(v)>.15
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      if(arm(a)||arm(b)||arm(c))selected.push(a,b,c)
    }
    if(!selected.length)return
    const geometry=new T.BufferGeometry()
    for(const name of Object.keys(src.attributes))geometry.setAttribute(name,src.attributes[name])
    geometry.setIndex(selected)
    const mesh=new T.SkinnedMesh(geometry,o.material)
    mesh.bind(o.skeleton,o.bindMatrix)
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    arms.add(mesh)
  })
  return arms
}

export function fingers(body:T.Object3D){
  const chain=(name:string)=>[1,2,3].map(i=>body.getObjectByName(name+'_0'+i+'_r')!)
  const digits=['index','middle','ring','pinky'].map(chain),thumb=chain('thumb')
  // Simplified rigs (the tab transport fixture) have no finger joints.
  const bones=[...digits.flat(),...thumb].filter(Boolean)
  const hand=body.getObjectByName('hand_r')!
  return {bones,close(q:T.Quaternion){
    if(bones.length!==15)return
    const axis=pos(digits[1][0]).sub(pos(hand)).normalize()
    const up=new T.Vector3(0,1,0).applyQuaternion(q)
    const from=pos(digits[0][0]).sub(pos(digits[3][0])).projectOnPlane(axis).normalize()
    const to=up.clone().projectOnPlane(axis).normalize()
    const roll=Math.atan2(axis.dot(from.clone().cross(to)),from.dot(to))
    rotate(hand,new T.Quaternion().setFromAxisAngle(axis,roll))
    // Fingers hook around the far edge of the handle. The thumb presses
    // down across the index finger instead of following the same curl.
    const inward=new T.Vector3(-1,0,0).applyQuaternion(q)
    for(const [i,[base,mid,tip]] of digits.entries()){
      aim(base,pos(mid).sub(pos(base)),inward.clone().addScaledVector(axis,.78-i*.09))
      aim(mid,pos(tip).sub(pos(mid)),inward.clone().addScaledVector(axis,-1.2))
    }
    aim(thumb[0],pos(thumb[1]).sub(pos(thumb[0])),inward.clone().addScaledVector(up,.55).add(axis))
    aim(thumb[1],pos(thumb[2]).sub(pos(thumb[1])),axis.clone().addScaledVector(up,-.4))
  }}
}

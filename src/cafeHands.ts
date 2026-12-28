import * as T from 'three'
import {aim,rotate} from './stride.ts'

const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())

// The view and photo model share a skeleton. Keep the view geometry private.
export function seatedArms(body:T.Group){
  const arms=new T.Group()
  arms.name='Seated arms'
  arms.visible=false
  body.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh)||!o.material.name.endsWith('.body'))return
    const src=o.geometry,indices=src.index!.array,selected:number[]=[]
    // Sam's hands are separate islands past the wrist cut used in
    // data/forearms.py. Keep those and the matching summer forearms only.
    const forearm=o.name==='Player forearms'
    const arm=(v:number)=>forearm||Math.abs(src.attributes.position.getX(v))>.3
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      if(arm(a)||arm(b)||arm(c))selected.push(a,b,c)
    }
    if(!selected.length)return
    const geometry=new T.BufferGeometry()
    for(const name of Object.keys(src.attributes))geometry.setAttribute(name,src.attributes[name])
    if(forearm){
      // Extend the exposed cuff towards the shoulder in bind space. Fade
      // the extension out before the elbow to preserve the wrist seam.
      const p=src.attributes.position.clone()
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),k=T.MathUtils.smoothstep(y,1.23,1.30)
        p.setXY(i,x-Math.sign(x)*.07*k,y+.10*k)
      }
      geometry.setAttribute('position',p)
    }
    geometry.setIndex(selected)
    const mesh=new T.SkinnedMesh(geometry,o.material)
    mesh.bind(o.skeleton,o.bindMatrix)
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    arms.add(mesh)
  })
  return arms
}

export function fingers(body:T.Object3D,side='_r'){
  const chain=(name:string)=>[1,2,3].map(i=>body.getObjectByName(name+'_0'+i+side)!)
  const digits=['index','middle','ring','pinky'].map(chain),thumb=chain('thumb')
  // Simplified rigs (the tab transport fixture) have no finger joints.
  const bones=[...digits.flat(),...thumb].filter(Boolean)
  const hand=body.getObjectByName('hand'+side)!
  // A hand lying on the table: palm down, knuckles raised, fingers loosely
  // bent so that the tips touch the wood. The outer fingers bend more.
  return {bones,rest(ahead:T.Vector3,inner:T.Vector3){
    if(bones.length!==15)return
    const axis=pos(digits[1][0]).sub(pos(hand)).normalize()
    const from=pos(digits[0][0]).sub(pos(digits[3][0])).projectOnPlane(axis).normalize()
    const to=inner.clone().addScaledVector(new T.Vector3(0,1,0),.12).projectOnPlane(axis).normalize()
    rotate(hand,new T.Quaternion().setFromAxisAngle(axis,Math.atan2(axis.dot(from.clone().cross(to)),from.dot(to))))
    for(const [i,[base,mid,tip]] of digits.entries()){
      const spread=inner.clone().multiplyScalar(.13-.09*i),bend=.09*i
      const way=(down:number)=>ahead.clone().add(spread).add(new T.Vector3(0,-down,0))
      aim(base,pos(mid).sub(pos(base)),way(.02+bend*.5))
      aim(mid,pos(tip).sub(pos(mid)),way(.52+bend))
      rotate(tip,new T.Quaternion().setFromAxisAngle(inner.clone().cross(ahead).y>0?inner:inner.clone().negate(),.3))
    }
    aim(thumb[0],pos(thumb[1]).sub(pos(thumb[0])),ahead.clone().addScaledVector(inner,.75).add(new T.Vector3(0,-.12,0)))
    aim(thumb[1],pos(thumb[2]).sub(pos(thumb[1])),ahead.clone().addScaledVector(inner,.2).add(new T.Vector3(0,-.12,0)))
  },close(q:T.Quaternion,centre:T.Vector3,radius:number){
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
    const across=new T.Vector3(0,0,1).applyQuaternion(q)
    for(const [base,mid,tip] of digits){
      // Curl in the handle's frame, even when the forearm points almost
      // straight at the cup. Keep the second knuckle outside the wall.
      const p=pos(base),link=pos(mid).sub(p),length=link.length()
      const dx=T.MathUtils.clamp(-p.sub(centre).dot(inward)-radius-.016,-length*.85,length*.85)
      const bend=inward.clone().multiplyScalar(dx).addScaledVector(across,-Math.sqrt(length*length-dx*dx))
      aim(base,link,bend)
      aim(mid,pos(tip).sub(pos(mid)),across.clone().addScaledVector(inward,-.1))
      // Share the curl with the last joint. Two joints alone fold flat.
      rotate(tip,new T.Quaternion().setFromAxisAngle(up,.62))
    }
    aim(thumb[0],pos(thumb[1]).sub(pos(thumb[0])),inward.clone().multiplyScalar(.35).addScaledVector(up,.55).add(axis))
    aim(thumb[1],pos(thumb[2]).sub(pos(thumb[1])),axis.clone().addScaledVector(up,-.4))
  }}
}

// The right forearm alone, on the skeleton and skin of the café view arms.
export function rightArm(arms:T.Group){
  const group=new T.Group()
  for(const o of arms.children){
    if(!(o instanceof T.SkinnedMesh))continue
    const x=o.geometry.attributes.position,index=o.geometry.index!,kept:number[]=[]
    for(let i=0;i<index.count;i+=3)if(x.getX(index.getX(i))<0)kept.push(index.getX(i),index.getX(i+1),index.getX(i+2))
    const geometry=new T.BufferGeometry()
    for(const name of Object.keys(o.geometry.attributes))geometry.setAttribute(name,o.geometry.attributes[name])
    geometry.setIndex(kept)
    const mesh=new T.SkinnedMesh(geometry,o.material)
    mesh.bind(o.skeleton,o.bindMatrix)
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    group.add(mesh)
  }
  return group
}

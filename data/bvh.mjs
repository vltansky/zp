// Reads a BVH recording: joint positions and turns from the T-pose at any second.
import {readFileSync} from 'node:fs'
import {Quaternion as Q,Vector3 as V} from 'three'

export function bvh(file){
  const lines=readFileSync(file,'utf8').split('\n').map(l=>l.trim().split(/\s+/))
  const joints=[],stack=[]
  let i=0
  for(;lines[i][0]!=='Frames:';i++){
    const [word,...rest]=lines[i]
    if(word==='ROOT'||word==='JOINT'||word==='End'){
      const parent=stack.at(-1),joint={name:word==='End'?parent.name+'End':rest[0],parent,channels:[]}
      joints.push(joint);stack.push(joint)
    }else if(word==='OFFSET')stack.at(-1).offset=new V(...rest.map(Number))
    else if(word==='CHANNELS')stack.at(-1).channels=rest.slice(1)
    else if(word==='}')stack.pop()
  }
  const frames=lines.slice(i+2).filter(l=>l.length>6).map(l=>l.map(Number)),rate=1/+lines[i+1][2]
  // Rotations at rest are identity, so a global rotation is the turn from the T-pose.
  const at=row=>{
    const pose=new Map()
    let k=0
    for(const {name,parent,offset,channels} of joints){
      const p=offset.clone(),q=new Q()
      for(const c of channels){
        const v=row[k++],axis=c[0].toLowerCase()
        if(c.endsWith('position')){if(!parent)p[axis]=v}
        else q.multiply(new Q().setFromAxisAngle(new V(+(axis==='x'),+(axis==='y'),+(axis==='z')),v*Math.PI/180))
      }
      const up=parent&&pose.get(parent.name)
      if(up){p.applyQuaternion(up.q).add(up.p);q.premultiply(up.q)}
      pose.set(name,{p,q})
    }
    return pose
  }
  const rest=new Map(joints.map(j=>[j.name,j]))
  const first=at(frames[1]),floor=Math.min(first.get('LeftToeBase').p.y,first.get('RightToeBase').p.y)
  return {rest,floor,seconds:(frames.length-1)/rate,at:t=>at(frames[Math.min(frames.length-1,Math.max(1,Math.round(t*rate)))])}
}

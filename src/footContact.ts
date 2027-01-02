import type {Run} from './stairPose.ts'
import * as T from 'three'
import {uploadFrom0} from './instanceTint.ts'

const soleOffsets=[-.012,.128] as const

// Sam's soles in bind space. Sample the toe and heel separately so a
// rolling foot never casts a solid dark print across its entire length.
export function footContact(limit:number,material:T.MeshBasicMaterial){
  // The projected planes can intersect a raised shoe on sloping ground.
  // Keep the texture alpha but never add its brown tint to dark footwear.
  material.color.setHex(0)
  material.opacity=.62
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,limit*5)
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage)
  shadows.frustumCulled=false
  shadows.count=0
  shadows.visible=false
  shadows.matrixAutoUpdate=shadows.matrixWorldAutoUpdate=false
  const stamp=new T.Matrix4(),sample=new T.Vector3()
  function add(root:T.Matrix4,x:number,z:number,width:number,length:number,height:number){
    stamp.makeScale(width,1,length).setPosition(x,height,z)
    shadows.setMatrixAt(shadows.count++,stamp.premultiply(root))
  }
  function foot(root:T.Matrix4,pose:T.Matrix4,side:number,run?:Run,heading=0){
    for(let i=0;i<2;i++){
      sample.set(side*.201,.002,soleOffsets[i]).applyMatrix4(pose)
      let plane=0
      if(run){
        // Project each sole sample separately. Heel and toe can straddle
        // a riser, where a single flat stamp would hang in the air.
        const {f,u,start}=run
        const a=heading+f.angle
        const along=u+sample.x*Math.cos(a)+sample.z*Math.sin(a)
        const at=along<0?0:along>f.span?f.span:(Math.floor(along/f.tread)+.5)*f.tread
        plane=f.level(start+at)-f.level(start+u)
      }
      const weight=1-T.MathUtils.smoothstep(sample.y-plane,run ? .012 : .007,run ? .108 : .054)
      if(weight>0)add(root,sample.x,sample.z,(run ? .336 : .236)*weight,.277*weight,plane+.024)
    }
  }
  function start(){shadows.count=0}
  function body(root:T.Matrix4){add(root,0,0,1.02,1.32,.046)}
  function finish(){
    shadows.visible=shadows.count>0
    if(!shadows.visible)return
    uploadFrom0(shadows.instanceMatrix,shadows.count*16)
  }
  return {shadows,start,body,foot,finish}
}

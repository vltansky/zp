import * as T from 'three'

const frustum=new T.Frustum()
const projScreen=new T.Matrix4()
const hidden:T.Object3D[]=[]

// Precompute a conservative world-space AABB for a static subtree so
// withFrustumCull can skip entire pages and landmarks before Three traverses them.
export function markCullBox(root:T.Object3D){
  const box=new T.Box3().setFromObject(root)
  if(box.isEmpty()||!Number.isFinite(box.min.x)||!Number.isFinite(box.max.x))return
  box.expandByScalar(1)
  root.userData.cullBox=box
  root.userData.cullReach=partsReach(root)
}

// The farthest range at which any part still shows, when every part hides by distance.
function partsReach(root:T.Object3D){
  let reach=0
  for(const o of root.children){
    if(!(o instanceof T.LOD))return Infinity
    const last=o.levels.at(-1)
    if(!last||last.object.children.length||last.object instanceof T.Mesh)return Infinity
    reach=Math.max(reach,last.distance)
  }
  return reach
}

let eye:T.Vector3|undefined
const eyePoint=new T.Vector3()
function cullList(children:T.Object3D[]){
  for(let i=0;i<children.length;i++){
    const child=children[i]
    if(!child.visible)continue
    const box=child.userData.cullBox as T.Box3|undefined
    if(box){
      // Part centres lie inside the box, so past this range all of them are hidden.
      if(eye&&box.distanceToPoint(eye)>child.userData.cullReach||!frustum.intersectsBox(box)){
        child.visible=false
        hidden.push(child)
      }
    }else if(child.name==='landmarks'){
      cullList(child.children)
    }
  }
}

// Temporarily hide static groups outside `camera`'s frustum for the duration
// of `fn`. Supports re-entrant nesting via the shared stack slice `[start..]`.
export function withFrustumCull<R>(camera:T.Camera,scene:T.Scene,fn:()=>R):R{
  projScreen.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(projScreen)
  const start=hidden.length
  // Distance ranges follow the eye, not the sun's cameras.
  eye=camera instanceof T.PerspectiveCamera&&camera.zoom===1?eyePoint.setFromMatrixPosition(camera.matrixWorld):undefined
  cullList(scene.children)
  try{
    return fn()
  }finally{
    for(let i=start;i<hidden.length;i++)hidden[i].visible=true
    hidden.length=start
  }
}

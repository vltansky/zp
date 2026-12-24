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
}

function cullList(children:T.Object3D[]){
  for(let i=0;i<children.length;i++){
    const child=children[i]
    if(!child.visible)continue
    const box=child.userData.cullBox as T.Box3|undefined
    if(box){
      if(!frustum.intersectsBox(box)){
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
  cullList(scene.children)
  try{
    return fn()
  }finally{
    for(let i=start;i<hidden.length;i++)hidden[i].visible=true
    hidden.length=start
  }
}

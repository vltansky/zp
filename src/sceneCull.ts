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

// A part hides by size when each piece is small and all of them together
// cover little: a hundred leaves are a crown, three bolts are nothing.
type Part={node:T.Object3D;x:number;y:number;z:number;spread:number;weight:number}
const sphere=new T.Sphere()
function measurePart(node:T.Object3D,mesh:T.Mesh):Part|undefined{
  if(mesh.children.length||mesh instanceof T.BatchedMesh)return
  const g=mesh.geometry as T.BufferGeometry
  if(!g.boundingSphere)g.computeBoundingSphere()
  let scale=mesh.matrixWorld.getMaxScaleOnAxis(),pieces=1
  if(mesh instanceof T.InstancedMesh){
    if(!mesh.boundingSphere)mesh.computeBoundingSphere()
    sphere.copy(mesh.boundingSphere!)
    const e=mesh.instanceMatrix.array
    let most=0
    for(let i=0;i<mesh.count*16;i+=16)
      most=Math.max(most,e[i]**2+e[i+1]**2+e[i+2]**2,e[i+4]**2+e[i+5]**2+e[i+6]**2,e[i+8]**2+e[i+9]**2+e[i+10]**2)
    scale*=Math.sqrt(most)
    pieces=mesh.count
  }else sphere.copy(g.boundingSphere!)
  sphere.applyMatrix4(mesh.matrixWorld)
  const size=g.boundingSphere!.radius*scale
  // Larger things never get small enough within the street view.
  if(!(size>0&&size<6))return
  return {node,x:sphere.center.x,y:sphere.center.y,z:sphere.center.z,spread:sphere.radius,weight:size*Math.max(1,Math.sqrt(pieces/12))}
}
function smallParts(root:T.Object3D){
  const parts:Part[]=[]
  root.traverse(o=>{
    // Street furniture and landmark details wrap small props in a visibility-range
    // LOD whose far level is empty; cull the LOD node itself so Three skips both
    // its LOD distance update and its draw call.
    if(o instanceof T.LOD){
      const first=o.levels[0]?.object,last=o.levels.at(-1)?.object
      if(first instanceof T.Mesh&&last&&!last.children.length&&!(last instanceof T.Mesh)){
        const part=measurePart(o,first)
        if(part)parts.push(part)
      }
      return
    }
    if(!(o instanceof T.Mesh)||o.parent instanceof T.LOD)return
    const part=measurePart(o,o)
    if(part)parts.push(part)
  })
  return parts
}

// Set from the frame budget. Zero draws everything, and then costs nothing.
export const partLimit={value:0}
let least=0,invLeast=0,least4=0
function hideParts(root:T.Object3D){
  const parts=(root.userData.smallParts??=smallParts(root)) as Part[]
  const ex=eyePoint.x,ey=eyePoint.y,ez=eyePoint.z
  for(let i=0;i<parts.length;i++){
    const p=parts[i]
    if(!p.node.visible)continue
    const dx=p.x-ex,dy=p.y-ey,dz=p.z-ez
    const thresh=p.spread+(p.weight>least4?p.weight*invLeast:4)
    if(dx*dx+dy*dy+dz*dz>thresh*thresh){p.node.visible=false;hidden.push(p.node)}
  }
}

let eye:T.Vector3|undefined
const eyePoint=new T.Vector3()
function cullList(children:T.Object3D[]){
  for(let i=0;i<children.length;i++){
    const child=children[i]
    if(!child.visible)continue
    const box=child.userData.cullBox as T.Box3|undefined
    if(box){
      const reach=child.userData.cullReach as number
      // Part centres lie inside the box, so past this range all of them are hidden.
      if(eye&&reach<Infinity&&box.distanceToPoint(eye)>reach||!frustum.intersectsBox(box)){
        child.visible=false
        hidden.push(child)
      }else if(eye&&least)hideParts(child)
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
  least=eye?partLimit.value*Math.tan((camera as T.PerspectiveCamera).fov*Math.PI/360):0
  invLeast=least>0?1/least:0
  least4=least*4
  cullList(scene.children)
  try{
    return fn()
  }finally{
    restore(start)
  }
}

function restore(start:number){
  for(let i=start;i<hidden.length;i++)hidden[i].visible=true
  hidden.length=start
}

// Three builds the visible list before collecting shadow casters. Restore
// offscreen blocks at that boundary so they can still shade the street.
export function cityPass(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
  const shadows=renderer.shadowMap.render.bind(renderer.shadowMap)
  let start=-1
  renderer.shadowMap.render=(lights,world,view)=>{
    if(start>=0&&world===scene&&view===camera){
      restore(start)
      start=-1
    }
    shadows(lights,world,view)
  }
  return (draw:()=>void)=>{
    camera.updateMatrixWorld()
    start=hidden.length
    try{withFrustumCull(camera,scene,draw)}
    finally{start=-1}
  }
}

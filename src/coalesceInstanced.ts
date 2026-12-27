import {rebind} from './damageParts.ts'
import * as T from 'three'
import {noWireShadow,spanStart} from './thinWires.ts'

const defaultBefore=T.Object3D.prototype.onBeforeRender
const defaultAfter=T.Object3D.prototype.onAfterRender

function isIdentityTransform(o:T.Object3D){
  const {position:p,quaternion:q,scale:s}=o
  return p.x===0&&p.y===0&&p.z===0&&
    q.x===0&&q.y===0&&q.z===0&&q.w===1&&
    s.x===1&&s.y===1&&s.z===1
}

function hasOwnKeys(o:Record<string,unknown>){
  for(const _ in o)return true
  return false
}

// Eligible static InstancedMeshes are direct children with identity local
// transform, no custom render hooks, no special userData flags, and no name
// (so named special meshes like `sunflecks` are never touched).
function eligible(o:T.Object3D):o is T.InstancedMesh{
  return o instanceof T.InstancedMesh&&
    o.visible&&
    o.count>0&&
    o.name===''&&
    o.children.length===0&&
    !o.morphTargetInfluences&&
    !Array.isArray(o.material)&&
    o.onBeforeRender===defaultBefore&&
    o.onAfterRender===defaultAfter&&
    !hasOwnKeys(o.userData)&&
    isIdentityTransform(o)
}

function binKey(m:T.InstancedMesh){
  const mat=m.material as T.Material
  return `${m.geometry.uuid}|${mat.uuid}|${m.castShadow?1:0}|${m.receiveShadow?1:0}|${m.frustumCulled?1:0}|${m.renderOrder}|${m.layers.mask}|${m.customDepthMaterial?.uuid??''}|${m.customDistanceMaterial?.uuid??''}|${m.instanceColor?1:0}`
}

// Coalesce sibling InstancedMeshes inside a static page sub-group that share
// identical geometry, material, shadow, layer, and rendering state into one
// InstancedMesh. Only direct children are eligible so LOD wrappers and
// per-subgroup ownership boundaries remain intact.
export function coalesceInstanced(root:T.Group):number{
  const bins=new Map<string,T.InstancedMesh[]>()
  for(const child of root.children){
    if(!eligible(child))continue
    const key=binKey(child)
    const list=bins.get(key)
    if(list)list.push(child)
    else bins.set(key,[child])
  }
  let saved=0
  for(const list of bins.values()){
    if(list.length<2)continue
    const first=list[0]
    const g=first.geometry
    const trisPer=(g.index?g.index.count:(g.attributes.position?.count??0))/3
    let total=0
    for(const m of list)total+=m.count
    // Keep frustum culling tight on heavy high-poly bins (e.g. dense crowns/fences).
    if(total*trisPer>8000)continue
    const merged=new T.InstancedMesh(first.geometry,first.material,total)
    const hasColor=!!first.instanceColor
    if(hasColor)merged.instanceColor=new T.InstancedBufferAttribute(new Float32Array(total*3),3)
    const dstMat=merged.instanceMatrix.array as Float32Array
    const dstCol=hasColor?merged.instanceColor!.array as Float32Array:undefined
    let offset=0
    const copy=(src:T.InstancedMesh,from:number,to:number)=>{
      dstMat.set((src.instanceMatrix.array as Float32Array).subarray(from*16,to*16),offset*16)
      if(dstCol)dstCol.set((src.instanceColor!.array as Float32Array).subarray(from*3,to*3),offset*3)
      rebind(src,merged,from,to,offset)
      offset+=to-from
    }
    // Overhead wires stay at the end, where the sun's pass leaves them out.
    for(const src of list)copy(src,0,spanStart(src))
    const spans=offset
    for(const src of list)copy(src,spanStart(src),src.count)
    noWireShadow(merged,spans)
    merged.instanceMatrix.needsUpdate=true
    if(merged.instanceColor)merged.instanceColor.needsUpdate=true
    merged.castShadow=first.castShadow
    merged.receiveShadow=first.receiveShadow
    merged.frustumCulled=first.frustumCulled
    merged.renderOrder=first.renderOrder
    merged.layers.mask=first.layers.mask
    if(first.customDepthMaterial)merged.customDepthMaterial=first.customDepthMaterial
    if(first.customDistanceMaterial)merged.customDistanceMaterial=first.customDistanceMaterial
    merged.computeBoundingSphere()
    for(const src of list){
      root.remove(src)
      // Dispose only the replaced mesh's per-instance buffers; shared
      // geometry and material remain owned by their module caches.
      src.dispose()
    }
    root.add(merged)
    saved+=list.length-1
  }
  return saved
}

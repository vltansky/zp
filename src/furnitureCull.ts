import * as T from 'three'

type Stamp=[T.Matrix4,T.Color]
// Street furniture of a 128 m page used to be one InstancedMesh per material
// and geometry, culled only as a whole. As with chunked MultiMeshes and
// visibility ranges in Godot, a heavy bin is split into sub-cells with tight
// bounds, and a part of small props is hidden beyond its visibility range.
const subCell=64,subSplit=8000
// A part disappears when its largest prop is below about one pixel at
// 1280 × 800, but never closer than the range of landmark details.
const minRange=90,pixels=700,margin=.08

// Light bins stay one draw: an extra call costs more than the triangles saved.
// Measured with qa/perf.mjs: 4000 triangles added 97 calls over five views for
// 217k fewer triangles, 8000 added 32 calls for 148k, 16000 left only bulvar.
export function subCells(geo:T.BufferGeometry,stamps:Stamp[]){
  const tris=(geo.index?geo.index.count:geo.attributes.position.count)/3
  if(tris*stamps.length<subSplit)return [stamps]
  const parts=new Map<string,Stamp[]>()
  for(const stamp of stamps){
    const e=stamp[0].elements,k=Math.floor(e[12]/subCell)+','+Math.floor(e[14]/subCell)
    const part=parts.get(k)
    if(part)part.push(stamp)
    else parts.set(k,[stamp])
  }
  return [...parts.values()]
}

// Wrap a part in a LOD whose far level is empty. The margin keeps a part
// from flickering when the camera stops right at its range.
export function visibilityRange(mesh:T.InstancedMesh,stamps:Stamp[]):T.Object3D{
  mesh.computeBoundingSphere()
  const geo=mesh.geometry
  if(!geo.boundingSphere)geo.computeBoundingSphere()
  let scale=0
  for(const [matrix] of stamps)scale=Math.max(scale,matrix.getMaxScaleOnAxis())
  const size=2*geo.boundingSphere!.radius*scale
  const {center,radius}=mesh.boundingSphere!
  const reach=Math.max(minRange,size*pixels)+radius
  // Furniture pages end near 320 m and the page LOD drops them first. A
  // longer range would only add a LOD update per part and frame.
  if(reach>480)return mesh
  const lod=new T.LOD()
  lod.position.copy(center)
  mesh.position.copy(center).negate()
  lod.addLevel(mesh,0)
  lod.addLevel(new T.Object3D(),reach,margin)
  return lod
}

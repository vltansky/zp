import * as T from 'three'

// Cache per-(material, usage-key) shallow clones so meshes with different
// WebGLProgram parameters (receiveShadow, InstancedMesh, BatchedMesh) never
// overwrite one another's cached program on a shared Material and thrash
// Three.js initMaterial()/getParameters() every frame.
type AttrDefaults=T.Material&{defaultAttributeValues?:Record<string,number[]>}
const variants=new WeakMap<T.Material,Map<string,T.Material>>()
const origins=new WeakMap<T.Material,T.Material>()

function copyShaderState(source:T.Material,target:T.Material){
  target.onBeforeCompile=source.onBeforeCompile
  target.customProgramCacheKey=source.customProgramCacheKey
  if(source.defines)target.defines={...source.defines}
  const defs=(source as AttrDefaults).defaultAttributeValues
  if(defs)(target as AttrDefaults).defaultAttributeValues={...defs}
  if(source instanceof T.MeshStandardMaterial&&target instanceof T.MeshStandardMaterial){
    target.emissiveIntensity=source.emissiveIntensity
  }
  // Material.copy() round-trips userData through JSON, dropping object refs.
  target.userData={...source.userData}
}

export function materialVariant<M extends T.Material>(source:M,key:string):M{
  let table=variants.get(source)
  if(!table)variants.set(source,table=new Map())
  let clone=table.get(key) as M|undefined
  if(!clone){
    clone=source.clone() as M
    copyShaderState(source,clone)
    table.set(key,clone)
    origins.set(clone,source)
  }
  return clone
}

export function materialSource<M extends T.Material>(material:M):M{
  return (origins.get(material) as M|undefined)??material
}

// Propagate late shader hooks (e.g. reflectCars, windowProbes) and runtime
// uniform properties (e.g. emissiveIntensity) to existing clones. Only flag
// needsUpdate when shader program hooks/defines actually changed.
export function syncMaterialVariants(source:T.Material){
  const table=variants.get(source)
  if(!table)return
  for(const clone of table.values()){
    const shaderChanged=clone.onBeforeCompile!==source.onBeforeCompile||clone.customProgramCacheKey!==source.customProgramCacheKey
    copyShaderState(source,clone)
    if(shaderChanged)clone.needsUpdate=true
  }
}

// Keep cloned variants (e.g. SkylineBatches BatchedMesh clones) hidden alongside
// their source material during auxiliary probe captures so they cannot sample the
// cubemap currently bound as the framebuffer.
export function setMaterialVisible(source:T.Material,visible:boolean){
  source.visible=visible
  const table=variants.get(source)
  if(!table)return
  for(const clone of table.values())clone.visible=visible
}

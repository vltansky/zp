import * as T from 'three'

type Street={group:T.Group;lod:number}

// Only the first neighbourhood needs a head start. Yield during traversal
// too, so a page with many already-drawn materials cannot monopolise a frame.
function* candidates(pages:Iterable<Street>,scene:T.Scene,known:(material:T.Material)=>boolean){
  const seen=new Set<T.Material>()
  let remaining=20,scan=64
  for(const {group,lod} of pages){
    if(lod>1)continue
    const stack:T.Object3D[]=[group]
    while(stack.length&&group.parent===scene){
      const mesh=stack.pop()!
      if(!--scan){
        scan=64
        yield
        if(group.parent!==scene)break
      }
      if(!mesh.visible)continue
      for(let i=mesh.children.length-1;i>=0;i--)stack.push(mesh.children[i])
      if(!(mesh instanceof T.Mesh))continue
      const m=mesh.material
      if(!(m instanceof T.MeshStandardMaterial||m instanceof T.MeshLambertMaterial)||seen.has(m))continue
      // Parked models share materials with ordinary meshes, but the
      // instanced shader is different even when the material is known.
      const parked=mesh instanceof T.InstancedMesh&&m.name
      if(!parked&&(!m.map||known(m)))continue
      seen.add(m)
      yield mesh
      if(!--remaining)return
    }
  }
}

export function turnShaders(pages:Iterable<Street>,scene:T.Scene,known:(material:T.Material)=>boolean,compile:(mesh:T.Mesh)=>void){
  const pending=candidates(pages,scene,known)
  let done=false
  return ()=>{
    if(done)return
    const step=pending.next()
    if(step.done)done=true
    else if(step.value)compile(step.value)
  }
}

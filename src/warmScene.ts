import * as T from 'three'
import {inSlices,resumeLater} from './startupWork.ts'

// Three defers uniform and attribute lookups until the first draw, even
// after compileAsync. Spread that driver work across the opening drive.
function* uniforms(programs:NonNullable<T.WebGLRenderer['info']['programs']>){
  for(const program of programs){
    program.getUniforms()
    yield
  }
}

export async function warmScene(renderer:T.WebGLRenderer,scene:T.Scene,cam:T.Camera){
  // A material on a parked instance needs a different program from the
  // same material on an ordinary mesh. Retain both without reparenting.
  const seen=new Set<string>(),meshes:T.Mesh[]=[]
  const depths:T.MeshDepthMaterial[]=[],shadows:T.Mesh[]=[]
  const textures=new Set<T.Texture>()
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const key=[o.type,o instanceof T.InstancedMesh,o instanceof T.InstancedMesh&&!!o.instanceColor,!!o.geometry.attributes.color,!!o.geometry.attributes.tangent,
      ...(Array.isArray(o.material)?o.material:[o.material]).map(m=>m.uuid)].join('/')
    if(seen.has(key))return
    seen.add(key)
    meshes.push(o)
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      for(const map of [m.map,m.normalMap,m.aoMap,m.roughnessMap]){
        if(map?.isTexture&&!map.isRenderTargetTexture&&map.image)textures.add(map)
      }
      if(!o.castShadow)continue
      // The shadow pass uses separate programs. Borrow the mesh layout
      // without changing the live material or taking ownership of its maps.
      if(o.customDepthMaterial){
        shadows.push(Object.assign(Object.create(o),{material:o.customDepthMaterial,children:[]}))
        continue
      }
      const depth=new T.MeshDepthMaterial()
      depths.push(depth)
      depth.side=m.shadowSide??(m.side===T.DoubleSide?T.DoubleSide:m.side===T.FrontSide?T.BackSide:T.FrontSide)
      depth.map=m.map
      depth.alphaMap=m.alphaMap
      depth.alphaTest=m.alphaTest
      shadows.push(Object.assign(Object.create(o),{material:depth,children:[]}))
    }
  })
  // Small batches keep the compiler from starving the opening WebGL context.
  await inSlices((function*(){
    for(const texture of textures){
      renderer.initTexture(texture)
      yield
    }
  })())
  const batch=new T.Group()
  let count=0
  async function compile(list:T.Mesh[]){
    for(let i=0;i<list.length;i+=24){
      batch.children=list.slice(i,i+24)
      await renderer.compileAsync(batch,cam,scene)
      const programs=renderer.info.programs??[]
      await inSlices(uniforms(programs.slice(count)))
      count=programs.length
      await resumeLater()
    }
  }
  await compile(meshes)
  // Three uses a null scene for depth draws, so their cache keys exclude
  // the exponential fog even when that fog is active on the colour pass.
  const fog=scene.fog
  scene.fog=null
  try{await compile(shadows)}finally{scene.fog=fog}
  // Keep temporary depth programs alive until Three owns the real variants.
  return ()=>{for(const m of depths)m.dispose()}
}

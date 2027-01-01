import * as T from 'three'
import {completeWarmup} from './warmScene.ts'
import {passLights} from './primeBody.ts'

const batch=8

// One mesh for every shader in the scene, drawn or not: a lod that is hidden
// now, a model whose car has not arrived, a landmark behind the camera.
export function citySamples(scene:T.Object3D,programs:(material:T.Material)=>Iterable<{id:number}>){
  const found=new Map<string,T.Mesh>()
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const instanced=o instanceof T.InstancedMesh
    for(const material of [o.material].flat() as T.Material[]){
      // The probe of hiddenDraws.ts paints nothing and asks the GPU questions.
      if(!material.colorWrite)continue
      const ids=Array.from(programs(material),p=>p.id)
      if(!ids.length)continue
      const key=[ids,o.type,instanced,instanced&&!!o.instanceColor,o.receiveShadow,o.castShadow].join('/')
      if(!found.has(key))found.set(key,o)
    }
  })
  return [...found.values()]
}

function inside(mesh:T.Object3D,scene:T.Object3D){
  let top=mesh
  while(top.parent)top=top.parent
  return top===scene
}

// The driver finishes a shader at its first draw and holds the picture for it.
// Do that for the whole city behind the loading screen, into a tiny target.
export async function primeCity(renderer:T.WebGLRenderer,scene:T.Scene,street:T.WebGLRenderTarget,cam:T.Camera){
  const gl=renderer.getContext() as WebGL2RenderingContext
  const list=citySamples(scene,m=>(renderer.properties.get(m) as {programs?:Map<string,{id:number}>}).programs?.values()??[])
  const pass=new T.Scene(),tiny=street.clone(),eye=cam.clone()
  pass.matrixWorldAutoUpdate=false
  eye.layers.enableAll()
  tiny.setSize(16,16)
  const suns=passLights(pass,scene,cam.getWorldPosition(new T.Vector3())),lights=pass.children.length
  try{
    for(let i=0;i<list.length&&!gl.isContextLost();i+=batch){
      const undo:(()=>void)[]=[],before=renderer.getRenderTarget()
      for(const mesh of list.slice(i,i+batch)){
        // The city streams between batches, and a page that left has freed its pictures.
        if(!inside(mesh,scene))continue
        const {children,visible,frustumCulled}=mesh,empty=mesh instanceof T.InstancedMesh&&!mesh.count
        mesh.children=[];mesh.visible=true;mesh.frustumCulled=false
        if(empty)mesh.count=1
        undo.push(()=>{Object.assign(mesh,{children,visible,frustumCulled});if(empty)mesh.count=0})
        // Not add(): the mesh stays where it hangs.
        pass.children.push(mesh)
      }
      try{
        renderer.setRenderTarget(tiny)
        renderer.render(pass,eye)
      }finally{
        renderer.setRenderTarget(before)
        pass.children.length=lights
        for(const back of undo)back()
      }
      await completeWarmup(gl)
    }
  }finally{
    for(const sun of suns)sun.dispose()
    tiny.dispose()
  }
}

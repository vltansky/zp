import {device} from './deviceProfile.ts'
import {WarmBudget} from './warmBudget.ts'
import * as T from 'three'
import {inSlices,resumeLater} from './startupWork.ts'

// Three defers uniform and attribute lookups until the first draw, even
// after compileAsync. Spread that driver work across the opening drive.
export function* uniforms(programs:NonNullable<T.WebGLRenderer['info']['programs']>){
  for(const program of programs){
    program.getUniforms()
    program.getAttributes()
    yield
  }
}

// A large command queue can starve the street animation. Let the
// browser process input before polling each batch, always with zero timeout.
// Cap the wait so a stalled mobile GPU driver or backgrounded tab never hangs.
export async function completeWarmup(gl:WebGL2RenderingContext){
  if(gl.isContextLost?.())return
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!sync)return
  const deadline=performance.now()+3000
  try{
    gl.flush()
    do{
      await new Promise(resolve=>setTimeout(resolve,4))
      if(gl.isContextLost?.()||performance.now()>=deadline)break
    }while(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)
  }finally{gl.deleteSync(sync)}
}

// Driver pipelines can still be built lazily when the first fragments are
// shaded. Render the actual visible triangles in batches into a tiny viewport,
// keeping the original geometry and instance identities so Three reuses VAOs.
async function primeVisible(renderer:T.WebGLRenderer,scene:T.Scene,cam:T.Camera){
  scene.updateMatrixWorld()
  cam.updateMatrixWorld()
  const view=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const pass=new T.Scene()
  pass.matrixWorldAutoUpdate=false
  pass.environment=scene.environment
  pass.environmentRotation.copy(scene.environmentRotation)
  pass.environmentIntensity=scene.environmentIntensity
  pass.background=scene.background
  pass.fog=scene.fog
  const visible:T.Object3D[]=[],suns:T.DirectionalLight[]=[]
  scene.traverseVisible(o=>{
    if(o instanceof T.DirectionalLight&&o.castShadow){
      // Never fill the real sun's cache with only one batch of buildings.
      // A private depth target exercises Three's actual shadow materials.
      const sun=o.clone()
      sun.target.position.copy(cam.position)
      sun.position.copy(cam.position).add(new T.Vector3(35,90,20))
      sun.target.updateMatrixWorld()
      sun.updateMatrixWorld()
      sun.shadow.mapSize.set(48,48)
      sun.shadow.autoUpdate=true
      suns.push(sun)
      pass.children.push(sun)
    }else if(o instanceof T.Light)pass.children.push(o)
    else if((o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line)&&o.layers.test(cam.layers)&&(!o.frustumCulled||view.intersectsObject(o)))visible.push(o)
  })
  const lights=pass.children.length
  try{
    // The HDR target owns its 48 px viewport. Changing the screen viewport
    // across a yield would shrink the street or undo a device rotation.
    const hdr=renderer.getRenderTarget()
    // Avoid submitting a whole group of cold driver pipelines together.
    const budget=new WarmBudget(device.mobile,8)
    for(let i=0;i<visible.length;){
      const start=performance.now()
      const end=i+(hdr||device.mobile?budget.size:1)
      const children=new Map<T.Object3D,T.Object3D[]>()
      try{
        for(const mesh of visible.slice(i,end)){
          if(mesh.children.length){
            children.set(mesh,mesh.children)
            mesh.children=[]
          }
          pass.children.push(mesh)
        }
        renderer.render(pass,cam)
        pass.background=null
      }finally{
        pass.children.length=lights
        for(const [mesh,original] of children)mesh.children=original
      }
      budget.record(performance.now()-start)
      i=end
      await completeWarmup(renderer.getContext() as WebGL2RenderingContext)
    }
  }finally{
    for(const sun of suns)sun.dispose()
  }
}

export async function warmScene(renderer:T.WebGLRenderer,scene:T.Scene,cam:T.Camera,prime=true,visibleOnly=false){
  // A material on a parked instance needs a different program from the
  // same material on an ordinary mesh. Retain both without reparenting.
  const seen=new Set<string>(),meshes:T.Mesh[]=[]
  const depths:T.MeshDepthMaterial[]=[],shadows:T.Mesh[]=[]
  const textures=new Set<T.Texture>()
  let shadowPass=false
  if(renderer.shadowMap.enabled)scene.traverseVisible(o=>{
    if(o instanceof T.Light&&o.castShadow)shadowPass=true
  })
  // Avoid uploading off-camera textures while the opening street and
  // the full scene coexist on a phone.
  let view:T.Frustum|undefined
  if(visibleOnly){
    scene.updateMatrixWorld()
    cam.updateMatrixWorld()
    view=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  }
  const collect=(o:T.Object3D)=>{
    if(!(o instanceof T.Mesh)||view&&o.frustumCulled&&!view.intersectsObject(o))return
    const key=[o.type,shadowPass&&o.castShadow,shadowPass&&o.customDepthMaterial?.uuid,o instanceof T.InstancedMesh,o instanceof T.InstancedMesh&&!!o.instanceColor,!!o.geometry.attributes.color,!!o.geometry.attributes.tangent,
      ...(Array.isArray(o.material)?o.material:[o.material]).map(m=>m.uuid)].join('/')
    if(seen.has(key))return
    seen.add(key)
    meshes.push(o)
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      for(const map of [m.map,m.normalMap,m.aoMap,m.roughnessMap]){
        if(map?.isTexture&&!map.isRenderTargetTexture&&map.image)textures.add(map)
      }
      if(!shadowPass||!o.castShadow)continue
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
  }
  if(view)scene.traverseVisible(collect)
  else scene.traverse(collect)
  // Some drivers enqueue uploads much faster than they consume them.
  // Bound the number in flight as well as time spent on the UI thread.
  if(device.mobile){
    const budget=new WarmBudget(true,16)
    const pending=[...textures]
    for(let i=0;i<pending.length;){
      const start=performance.now(),end=Math.min(pending.length,i+budget.size)
      do{renderer.initTexture(pending[i++])}while(i<end&&performance.now()-start<4)
      budget.record(performance.now()-start)
      await completeWarmup(renderer.getContext() as WebGL2RenderingContext)
    }
  }else await inSlices((function*(){
    for(const texture of textures){
      renderer.initTexture(texture)
      yield
    }
  })())
  const batch=new T.Group()
  let count=0
  const budget=new WarmBudget(device.mobile,24)
  async function compile(list:T.Mesh[]){
    for(let i=0;i<list.length;){
      batch.children=list.slice(i,i+budget.size)
      i+=batch.children.length
      const start=performance.now()
      const ready=renderer.compileAsync(batch,cam,scene)
      budget.record(performance.now()-start)
      await ready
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
  if(prime)await primeVisible(renderer,scene,cam)
  // Keep temporary depth programs alive until Three owns the real variants.
  return ()=>{for(const m of depths)m.dispose()}
}

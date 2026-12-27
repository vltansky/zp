import {retailReady} from './retailMarks.ts'
import {updateLampGrid} from './lampGrid.ts'
import * as T from 'three'
import {urgent} from './streamPolicy.ts'
import {District} from './stream.ts'
import type {GroundQueue} from './groundQueue.ts'
import {device} from './deviceProfile.ts'
import {cacheArrayUniforms} from './uniformCache.ts'
import {filmCurve} from './filmCurve.ts'
import {Atmosphere,skyReady} from './light.ts'
import {aerial,prepareAerial} from './aerial.ts'
import {localColor,localNormal} from './surfaceLayers.ts'
import {roomTexture} from './roomLight.ts'
import {followCamera} from './followCamera.ts'
import {arrivalCamera} from './arrivalCamera.ts'
import {completeWarmup} from './warmScene.ts'
import {progress} from './startup.ts'
import {damArrival} from './damba.ts'
import {embankment} from './embankment.ts'
import quarterViews from '../qa/quarterViews.json'
import captures from '../qa/cameras.json'
import type {Place} from './types.ts'
import type {Player} from './motion.ts'

export function placeWalker(p:Player,place:Place){
  const view=quarterViews.find(c=>c.id===place.id)??(place.id==='damba'?damArrival:captures.find(c=>c.id===place.id&&c.arrival&&c.x===place.p[0]&&c.z===place.p[1]))
  p.place(view?{...place,p:[view.x,view.z]}:place)
  if(view){p.yaw=view.yaw;p.pitch=view.pitch}
  return view
}

// Use the gameplay page builder, collision geometry and shaders. The complete
// survey later takes over the same canvas and its uploaded texture arrays.
export async function prepare(scene:T.Scene,camera:T.PerspectiveCamera,p:Player,ground:GroundQueue,cover:string){
  await retailReady
  const renderer=new T.WebGLRenderer({canvas:document.querySelector<HTMLCanvasElement>('#game')!,
    powerPreference:'high-performance'})
  cacheArrayUniforms(renderer.getContext() as WebGL2RenderingContext)
  renderer.capabilities.maxTextureSize=Math.min(renderer.capabilities.maxTextureSize,device.textureSize)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  filmCurve(renderer)
  const sky=new Atmosphere(scene,Math.min(renderer.capabilities.maxTextureSize,device.shadowMapSize))
  const gl=renderer.getContext() as WebGL2RenderingContext,info=gl.getExtension('WEBGL_debug_renderer_info')
  const software=!!info&&/SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  if(software&&p.drive){
    sky.quality=0
    sky.reduce(true)
    scene.environment=null
  }
  // This short scene always runs in clear daylight. Omit the five
  // unlit night sources from the material programs.
  if(p.drive&&sky.light===1)scene.remove(sky.headlights,...sky.lights)
  const deck=!p.drive&&p.world.city.places[0].id==='damba'?embankment():undefined
  if(deck)scene.add(deck)
  const district=new District(p.world,scene,ground,false)
  // Queue immutable textures as they decode. Otherwise the first use
  // interleaves uploads and mip generation with shader compilation.
  let disposed=false
  const upload=(map:T.Texture)=>{if(!disposed&&map.image)renderer.initTexture(map)}
  // Finish the four pages around the arrival lane before streaming the outer blocks.
  try{
    const lens=camera.fov<40?Math.atan(Math.tan(camera.fov*Math.PI/360)*innerWidth/innerHeight):undefined
    const streets=district.prepare(p.x,p.z,p.yaw,sky.quality,{limit:p.drive?125:urgent,lens})
    // Compile while layers decode. Walking immediately widens the lens,
    // so off-axis materials must be ready for the first joystick input.
    const compiled=!p.drive&&Promise.all([streets,skyReady]).then(()=>renderer.compileAsync(scene,camera))
    await Promise.all([streets,compiled,
      skyReady.then(()=>upload(sky.sky)),roomTexture,
      localColor.ready.then(()=>upload(localColor.value)),
      localNormal.ready.then(()=>upload(localNormal.value)),
      prepareAerial(cover).then(()=>upload(aerial))])
  }catch(error){
    disposed=true
    district.dispose()
    renderer.dispose()
    throw error
  }
  // Three sizes two cube maps and its reflection blur passes from the
  // panorama, even for a camera pointing straight at the ground. Use a
  // separate lighting probe here and retain the original car/sky texture.
  let probe:T.CanvasTexture|undefined
  if(sky.sky.image?.width>1024){
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=512
    const ctx=canvas.getContext('2d')
    if(ctx){
      ctx.drawImage(sky.sky.image,0,0,1024,512)
      probe=new T.CanvasTexture(canvas,T.EquirectangularReflectionMapping)
      probe.colorSpace=sky.sky.colorSpace
      scene.background=probe
      if(!software)scene.environment=probe
    }
  }
  progress(90)
  p.obstacle=(x,z,r,_moving,climb)=>district.obstacle(x,z,r,climb)
  const shot=arrivalCamera(p.drive),follow=followCamera(camera,matchMedia('(prefers-reduced-motion: reduce)').matches)
  // A software renderer may still be shading the previous street frame.
  // Do not fill the GPU queue or delay simulation and the background survey.
  let pending:WebGLSync|null=null
  return {renderer,sky:sky.sky,software,
    drawArrival(draw:()=>void){
      // Page-sized bounding spheres frequently cross the overhead camera
      // even when every triangle is behind it. Test a tighter box before
      // Three uploads buffers and links a shader for an invisible batch.
      camera.updateMatrixWorld()
      const view=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      const hidden:T.Mesh[]=[],box=new T.Box3()
      for(const page of district.pages.values())page.group.traverseVisible(mesh=>{
        if(!(mesh instanceof T.Mesh)||!mesh.frustumCulled||mesh.children.length||
          !software&&mesh.castShadow||!view.intersectsObject(mesh))return
        const geometry=mesh instanceof T.InstancedMesh?mesh:mesh.geometry
        if(!geometry.boundingBox)geometry.computeBoundingBox()
        if(!geometry.boundingBox||geometry.boundingBox.isEmpty())return
        // Give animated vegetation and facade offsets room to move.
        box.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld).expandByScalar(3)
        if(!view.intersectsBox(box)){
          hidden.push(mesh)
          mesh.visible=false
        }
      })
      try{draw()}finally{for(const mesh of hidden)mesh.visible=true}
    },
    available(){
      if(!pending)return true
      if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED)return false
      gl.deleteSync(pending)
      pending=null
      return true
    },
    submitted(){pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)},
    frame(dt:number,playing:boolean,elapsed:number){
      if(playing){
        district.update(p.x,p.z,p.yaw,sky.quality,p.yaw+(p.drive&&p.speed<-.15?Math.PI:0),0,1,false,p.drive)
        // The full renderer streams the skyline. Restrict this short-lived
        // queue to the occupied street and the next visible blocks.
        if(p.drive)district.loadDrive(p.speed,dt,true)
        else district.load(2)
      }
      follow(p,false,playing?dt:0)
      if(p.drive)shot.frame(camera,p,playing?elapsed:0)
      updateLampGrid(district.heads,camera.position.x,camera.position.z)
      sky.frame(camera.position,performance.now()*.001,p,0,district.lamps,district.shadowRevision,true,false)
    },
    ready:()=>completeWarmup(gl),
    dispose(){
      if(pending)gl.deleteSync(pending)
      // Retire only the opening deck's buffers. Its materials and
      // instanced geometry are shared with the permanent city.
      deck?.traverse(o=>{
        if(o instanceof T.InstancedMesh)o.dispose()
        else if(o instanceof T.Mesh)o.geometry.dispose()
      })
      probe?.dispose()
      shot.stop()
      district.dispose()
      sky.sun.shadow.dispose()
    }}
}

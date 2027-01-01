import * as T from 'three'
import {completeWarmup} from './warmScene.ts'

// The street's own sky and lights for a pass beside the picture.
export function passLights(pass:T.Scene,scene:T.Scene,center:T.Vector3){
  const suns:T.DirectionalLight[]=[]
  pass.environment=scene.environment
  pass.environmentRotation.copy(scene.environmentRotation)
  pass.environmentIntensity=scene.environmentIntensity
  pass.fog=scene.fog
  scene.traverseVisible(o=>{
    if(!(o instanceof T.Light))return
    if(!(o instanceof T.DirectionalLight&&o.castShadow)){pass.children.push(o);return}
    // The real sun keeps its map: a private one exercises the shadow shaders.
    const sun=o.clone()
    sun.target.position.copy(center)
    sun.position.copy(center).add(new T.Vector3(35,90,20))
    sun.target.updateMatrixWorld()
    sun.updateMatrixWorld()
    sun.shadow.mapSize.set(48,48)
    sun.shadow.autoUpdate=true
    suns.push(sun)
    pass.children.push(sun)
  })
  return suns
}

// Linking a shader is half of the work. The driver builds its pipeline at the
// first draw, which held the picture for a fifth of a second per material when
// the first players arrived. Draw a new material once into a tiny target that
// has the format of the street's, with the street's own lights and shadows.
export function bodyPrimer(renderer:T.WebGLRenderer,scene:T.Scene,street:T.WebGLRenderTarget){
  const pass=new T.Scene(),eye=new T.PerspectiveCamera(50,1,.1,500),ball=new T.Sphere()
  pass.matrixWorldAutoUpdate=false
  let tiny:T.WebGLRenderTarget|undefined
  /** Draws a mesh where it stands and resolves with the milliseconds it took the GPU. */
  return async(mesh:T.Mesh)=>{
    if(!tiny){tiny=street.clone();tiny.setSize(16,16)}
    if(mesh instanceof T.SkinnedMesh&&!mesh.boundingSphere)mesh.computeBoundingSphere()
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
    ball.copy((mesh instanceof T.SkinnedMesh?mesh.boundingSphere:null)??mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld)
    const reach=Math.max(.5,ball.radius)
    eye.position.copy(ball.center).add(new T.Vector3(0,reach*.5,reach*2.5))
    eye.lookAt(ball.center)
    eye.updateMatrixWorld()
    const suns=passLights(pass,scene,ball.center)
    pass.children.push(mesh)
    const gl=renderer.getContext() as WebGL2RenderingContext
    await completeWarmup(gl)
    const from=performance.now(),before=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(tiny)
      renderer.render(pass,eye)
    }finally{
      renderer.setRenderTarget(before)
      pass.children.length=0
      for(const sun of suns)sun.dispose()
    }
    await completeWarmup(gl)
    return performance.now()-from
  }
}

import * as T from 'three'
import {size,type World} from './geography.ts'
import {groundSample} from './surface.ts'

// Only what the opening picture will ask for: hidden and distant objects would
// add programs that nobody waits for.
function* inView(scene:T.Scene,eye:T.PerspectiveCamera){
  const view=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
  const stack=[...scene.children],ball=new T.Sphere(),at=new T.Vector3()
  while(stack.length){
    const o=stack.pop()!
    if(!o.visible)continue
    // The level of detail is set by the first picture, so choose it here.
    if(o instanceof T.LOD){
      const level=o.getObjectForDistance(at.setFromMatrixPosition(o.matrixWorld).distanceTo(eye.position))
      if(level)stack.push(level)
      continue
    }
    stack.push(...o.children)
    if(!(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line||o instanceof T.Sprite))continue
    if(o instanceof T.InstancedMesh&&!o.count)continue
    if(o.frustumCulled&&!(o instanceof T.Sprite)){
      const own=o instanceof T.InstancedMesh?o:o.geometry
      if(!own.boundingSphere)own.computeBoundingSphere()
      if(!view.intersectsSphere(ball.copy(own.boundingSphere!).applyMatrix4(o.matrixWorld)))continue
    }
    yield o
  }
}

// Off for players. In the first minutes of a trial on half of computer loads,
// 1 January 2027, Windows assembled the city slower with it: about 10 s
// against 4 s. Until that is explained only ?shaders=early turns it on.
export function chosen(search:string,share=0,chance=Math.random()){
  const fixed=new URLSearchParams(search).get('shaders')
  return fixed?fixed!=='late':chance<share
}

// A driver builds programs on its own threads, but the city used to ask for all
// of them in its first picture, after everything else was ready. Asked earlier,
// they are built while the main thread still assembles the streets.
// Computers only: an iPhone that builds while it uploads loses graphics, ADR 0002.
export function earlyShaders(renderer:T.WebGLRenderer,scene:T.Scene,cam:T.PerspectiveCamera,world:World,report?:(name:string)=>void){
  const early=chosen(location.search)
  report?.(early?'shaders-early':'shaders-late')
  if(!early)return
  // The key of a program covers the linear HDR buffer that the city is drawn into.
  const buffer=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const ask=(objects:Iterable<T.Object3D>)=>{
    const batch=new T.Object3D()
    batch.traverse=visit=>{for(const o of objects)visit(o)}
    const before=renderer.getRenderTarget()
    renderer.setRenderTarget(buffer)
    try{renderer.compile(batch,cam,scene)}
    finally{renderer.setRenderTarget(before)}
    // Chrome may otherwise keep the request until the next picture.
    renderer.getContext().flush()
  }
  return {
    ground:([x,z]:readonly number[])=>ask([groundSample(world,world.at(Math.floor(x/size),Math.floor(z/size)))]),
    street(p:{x:number;y:number;z:number;yaw:number}){
      const eye=new T.PerspectiveCamera(cam.fov,cam.aspect,.1,cam.far)
      const x=Math.sin(p.yaw),z=-Math.cos(p.yaw)
      // Behind the car, where the first picture is taken from.
      eye.position.set(p.x-6*x,p.y+2,p.z-6*z)
      eye.lookAt(p.x,p.y+2,p.z)
      eye.updateMatrixWorld()
      scene.updateMatrixWorld()
      ask(inView(scene,eye))
    }
  }
}

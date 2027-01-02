import type * as T from 'three'

// Three prepares the shader and all uniforms of a pool without instances, such
// as boats out of sight, and then draws nothing. Skip those draws. Each pool
// still comes back now and then, so that a shader for new lighting is ready
// before the pool fills.
const ready=Symbol('ready'),shadowReady=Symbol('shadowReady')
type Draw=T.WebGLRenderer['renderBufferDirect']

export function skipEmptyPools(renderer:T.WebGLRenderer,period=64){
  const direct:Draw=renderer.renderBufferDirect
  renderer.renderBufferDirect=(camera,scene,geometry,material,object,group)=>{
    const pool=object as T.InstancedMesh&{[ready]?:boolean;[shadowReady]?:boolean}
    if(!pool.isInstancedMesh||pool.count){direct.call(renderer,camera,scene,geometry,material,object,group);return}
    // Three passes no scene for shadows, which use separate depth shaders.
    const flag=scene?ready:shadowReady
    if(pool[flag]&&(renderer.info.render.frame+pool.id)%period)return
    // A shader that is still linking throws here and leaves the pool unready.
    direct.call(renderer,camera,scene,geometry,material,object,group)
    pool[flag]=true
  }
}

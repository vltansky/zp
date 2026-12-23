import * as T from 'three'
import {leftOut} from './programReady.ts'

// Streets, buildings and parked cars change only when pages stream, the sun
// moves or the coverage snaps to the next grid cell. Keep their depth in a
// second target and draw only the moving actors over a copy of it each frame.
export class ShadowCache{
  private cache:T.RenderTarget|null=null
  dirty=true
  dispose(){
    this.cache?.depthTexture?.dispose()
    this.cache?.dispose()
    this.cache=null
    this.dirty=true
  }
  // Runs inside Three's own shadow step, where the render state is valid.
  // Other lights and auxiliary views keep the stock path.
  install(renderer:T.WebGLRenderer,light:T.DirectionalLight,actors:T.Object3D[]){
    const shadowMap=renderer.shadowMap,base=shadowMap.render.bind(shadowMap)
    shadowMap.render=(lights,scene,camera)=>{
      if(!shadowMap.enabled||!shadowMap.autoUpdate||!light.shadow.needsUpdate||!lights.includes(light)){base(lights,scene,camera);return}
      const rest=lights.filter(l=>l!==light)
      if(rest.length){
        const due=rest.filter(l=>(l as T.DirectionalLight).shadow?.needsUpdate),incomplete=leftOut(renderer)
        base(rest,scene,camera)
        if(incomplete())for(const l of due)(l as T.DirectionalLight).shadow.needsUpdate=true
      }
      this.render(renderer,base,scene,camera,light,actors)
    }
  }
  private render(renderer:T.WebGLRenderer,base:T.WebGLShadowMap['render'],scene:T.Scene,camera:T.Camera,light:T.DirectionalLight,actors:T.Object3D[]){
    const shadow=light.shadow
    const hidden:T.Object3D[]=[]
    const hide=(o:T.Object3D)=>{if(o.visible){o.visible=false;hidden.push(o)}}
    const pass=()=>{
      shadow.needsUpdate=true
      try{base([light],scene,camera)}
      finally{for(const o of hidden)o.visible=true;hidden.length=0}
    }
    const {x,y}=shadow.mapSize
    if(this.cache&&(this.cache.width!==x||this.cache.height!==y))this.dispose()
    if(this.dirty){
      const live=shadow.map
      shadow.map=this.cache
      actors.forEach(hide)
      const incomplete=leftOut(renderer)
      pass()
      this.cache=shadow.map;shadow.map=live
      // A mesh still waiting for its shader would lose its shadow until the
      // next page arrives, so draw the static depth again next frame.
      this.dirty=incomplete()
    }
    const still=scene.children.filter(o=>!(o instanceof T.Light)&&!actors.includes(o))
    // Let Three allocate the live target once, with nothing drawn into it.
    if(!shadow.map){still.forEach(hide);actors.forEach(hide);pass()}
    const gl=renderer.getContext() as WebGL2RenderingContext,state=renderer.state
    const buffer=(target:T.RenderTarget)=>(renderer.properties.get(target) as {__webglFramebuffer:WebGLFramebuffer}).__webglFramebuffer
    const current=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    state.setScissorTest(false)
    state.buffers.depth.setMask(true)
    state.bindFramebuffer(gl.READ_FRAMEBUFFER,buffer(this.cache!))
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,buffer(shadow.map!))
    gl.blitFramebuffer(0,0,x,y,0,0,x,y,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
    state.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
    renderer.setRenderTarget(current,face,level)
    // The copied static depth must survive the actor pass.
    still.forEach(hide)
    const clear=renderer.clear
    renderer.clear=()=>{}
    try{pass()}finally{renderer.clear=clear}
  }
}

import * as T from 'three'
import {leftOut} from './programReady.ts'
import type {FarShadow} from './sunCascade.ts'

// Leaves and the flag bend in the breeze. Everything else that is not an
// actor keeps its depth until pages stream, the sun moves or the coverage
// snaps to the next grid cell.
const swayLayer=3
const sways=(o:T.Object3D):o is T.Mesh=>o instanceof T.Mesh&&o.castShadow&&
  (!!o.geometry.userData.sway||!!o.customDepthMaterial?.userData.sway&&!!o.geometry.attributes.crownFoot)

// Three attaches four unused colour bytes to every depth texel. One is enough
// to complete the framebuffer and pays for the extra layers kept here.
function shadowTarget(size:T.Vector2){
  const depthTexture=new T.DepthTexture(size.x,size.y,T.UnsignedIntType)
  depthTexture.compareFunction=T.LessEqualCompare
  depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
  return new T.WebGLRenderTarget(size.x,size.y,{format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture})
}
function free(target:T.WebGLRenderTarget|null){
  target?.depthTexture?.dispose()
  target?.dispose()
}

// Three layers of depth: still things, the same with leaves over them, and
// the live map with the moving actors drawn over a copy every frame.
export class ShadowCache{
  private still:T.WebGLRenderTarget|null=null
  private leafy:T.WebGLRenderTarget|null=null
  private spare:T.WebGLRenderTarget|null=null
  private swaying:T.Mesh[]=[]
  private slice=-1
  private gaps=false
  private readonly built=new T.Matrix4()
  dirty=true
  // The breeze moved: only the leaves need new depth.
  stirred=true
  dispose(){
    free(this.still);free(this.leafy)
    this.still=this.leafy=null
    this.dirty=true
  }
  // Runs inside Three's own shadow step, where the render state is valid.
  // Other lights and auxiliary views keep the stock path.
  install(renderer:T.WebGLRenderer,light:T.DirectionalLight,far:FarShadow,actors:T.Object3D[]){
    const shadowMap=renderer.shadowMap,base=shadowMap.render.bind(shadowMap)
    shadowMap.render=(lights,scene,camera)=>{
      if(!shadowMap.enabled||!shadowMap.autoUpdate){base(lights,scene,camera);return}
      const near=lights.includes(light)&&light.shadow.needsUpdate
      const distant=lights.includes(far.light)
      // Full-screen passes come here with no lights. Free the spare only when
      // the distant shadow itself is off.
      if(!far.light.castShadow)this.dropSpare()
      const rest=lights.filter(l=>!(near&&l===light)&&!(distant&&l===far.light))
      if(rest.length)base(rest,scene,camera)
      if(distant)this.renderFar(renderer,base,scene,camera,far)
      if(near)this.render(renderer,base,scene,camera,light,actors)
    }
  }
  private dropSpare(){
    free(this.spare)
    this.spare=null
    this.slice=-1
  }
  // A step along the street redraws several hundred distant casters. Build
  // that map beside the visible one, a share per frame, and swap it in whole.
  private renderFar(renderer:T.WebGLRenderer,base:T.WebGLShadowMap['render'],scene:T.Scene,camera:T.Camera,far:FarShadow){
    const {light}=far,{shadow}=light
    if(shadow.needsUpdate){
      if(far.gradual&&shadow.map){
        this.slice=0
        far.building=true
      }else{
        this.slice=-1
        far.gradual=far.building=false
        const incomplete=leftOut(renderer)
        shadow.map??=shadowTarget(shadow.mapSize)
        base([light],scene,camera)
        // Meshes waiting for their shader would stay without a shadow here.
        if(incomplete())shadow.needsUpdate=true
        return
      }
    }
    if(!far.building||this.slice<0)return
    const {x}=shadow.mapSize
    if(this.spare&&this.spare.width!==x){free(this.spare);this.spare=null}
    const shown=shadow.map as T.WebGLRenderTarget,matrix=this.built.copy(shadow.matrix),mask=shadow.camera.layers.mask
    if(!this.slice)this.gaps=false
    const incomplete=leftOut(renderer),clear=renderer.clear
    shadow.map=this.spare??=shadowTarget(shadow.mapSize)
    shadow.camera.layers.mask=far.slices[this.slice]
    if(this.slice)renderer.clear=()=>{}
    shadow.needsUpdate=true
    try{base([light],scene,camera)}
    finally{
      renderer.clear=clear
      shadow.camera.layers.mask=mask
      shadow.needsUpdate=false
    }
    this.gaps||=incomplete()
    if(++this.slice<far.slices.length){
      // Streets keep sampling the finished map through its own matrix.
      shadow.map=shown
      shadow.matrix.copy(matrix)
      return
    }
    this.spare=shown
    this.slice=-1
    far.building=false
    // Stays gradual, so the retry is spread out too.
    far.gradual=shadow.needsUpdate=this.gaps
  }
  private render(renderer:T.WebGLRenderer,base:T.WebGLShadowMap['render'],scene:T.Scene,camera:T.Camera,light:T.DirectionalLight,actors:T.Object3D[]){
    const {shadow}=light,{mapSize}=shadow
    const hidden:T.Object3D[]=[]
    const hide=(o:T.Object3D)=>{if(o.visible){o.visible=false;hidden.push(o)}}
    // Returns whether a mesh still waiting for its shader was left out. It
    // would lose its shadow until the next change, so the layer stays due.
    const draw=(target:T.WebGLRenderTarget,over:boolean)=>{
      const live=shadow.map,clear=renderer.clear,incomplete=leftOut(renderer)
      shadow.map=target
      shadow.needsUpdate=true
      // Depth copied from the layer below must survive.
      if(over)renderer.clear=()=>{}
      try{base([light],scene,camera)}
      finally{
        renderer.clear=clear
        shadow.map=live
        for(const o of hidden)o.visible=true
        hidden.length=0
      }
      return incomplete()
    }
    if(this.still&&(this.still.width!==mapSize.x||this.still.height!==mapSize.y))this.dispose()
    if(this.dirty||!this.still){
      this.still??=shadowTarget(mapSize)
      this.swaying=[]
      scene.traverse(o=>{if(sways(o)){o.layers.enable(swayLayer);this.swaying.push(o)}})
      actors.forEach(hide)
      this.swaying.forEach(hide)
      this.dirty=draw(this.still,false)
      this.stirred=true
    }
    let source=this.still
    if(this.swaying.length){
      source=this.leafy??=shadowTarget(mapSize)
      if(this.stirred){
        this.copy(renderer,this.still,source)
        const {layers}=shadow.camera,mask=layers.mask
        layers.set(swayLayer)
        try{this.stirred=draw(source,true)}finally{layers.mask=mask}
      }
    }
    const live=(shadow.map??=shadowTarget(mapSize)) as T.WebGLRenderTarget
    this.copy(renderer,source,live)
    for(const o of scene.children)if(!(o instanceof T.Light)&&!actors.includes(o))hide(o)
    draw(live,true)
  }
  private copy(renderer:T.WebGLRenderer,from:T.WebGLRenderTarget,to:T.WebGLRenderTarget){
    renderer.initRenderTarget(to)
    const gl=renderer.getContext() as WebGL2RenderingContext,state=renderer.state
    const buffer=(target:T.WebGLRenderTarget)=>(renderer.properties.get(target) as {__webglFramebuffer:WebGLFramebuffer}).__webglFramebuffer
    const current=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    const {width:x,height:y}=from
    state.setScissorTest(false)
    state.buffers.depth.setMask(true)
    state.bindFramebuffer(gl.READ_FRAMEBUFFER,buffer(from))
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,buffer(to))
    gl.blitFramebuffer(0,0,x,y,0,0,x,y,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
    state.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
    renderer.setRenderTarget(current,face,level)
  }
}

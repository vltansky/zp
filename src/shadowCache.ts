import * as T from 'three'
import {device} from './deviceProfile.ts'
import {leftOut} from './programReady.ts'
import {withFrustumCull} from './sceneCull.ts'
import type {FarShadow} from './sunCascade.ts'

// Leaves and the flag bend in the breeze. Everything else that is not an
// actor keeps its depth until pages stream, the sun moves or the coverage
// snaps to the next grid cell.
const swayLayer=3
// On mobile TBDR GPUs, throttle canopy sway shadow depth blits + passes to
// ~3 Hz instead of the 8 Hz breeze tick; static/dirty rebuilds draw immediately.
const mobileSwayInterval=333
// On mobile live play (gradualNear), pace moving-actor shadow blits + draws to
// ~30 Hz (33 ms) instead of 60 Hz; static/sway rebuilds and QA captures draw immediately.
const mobileActorInterval=33
const sways=(o:T.Object3D):o is T.Mesh=>o instanceof T.Mesh&&o.castShadow&&
  (!!o.geometry.userData.sway||!!o.customDepthMaterial?.userData.sway&&!!o.geometry.attributes.crownFoot)

// Three attaches four unused colour bytes to every depth texel. One is enough
// to complete the framebuffer and pays for the extra layers kept here.
function shadowTarget(size:T.Vector2,type:T.TextureDataType=T.UnsignedIntType){
  const depthTexture=new T.DepthTexture(size.x,size.y,type)
  depthTexture.compareFunction=T.LessEqualCompare
  depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
  return new T.WebGLRenderTarget(size.x,size.y,{format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture})
}
function free(target:T.WebGLRenderTarget|null){
  target?.depthTexture?.dispose()
  target?.dispose()
}
const noop=()=>{}
const colorAttachment=[0x8ce0] // gl.COLOR_ATTACHMENT0
const framebuffer=(renderer:T.WebGLRenderer,target:T.WebGLRenderTarget)=>
  (renderer.properties.get(target) as {__webglFramebuffer?:WebGLFramebuffer}).__webglFramebuffer
function discardColor(renderer:T.WebGLRenderer,target:T.WebGLRenderTarget|null){
  if(!target)return
  const gl=renderer.getContext() as WebGL2RenderingContext|undefined
  if(!gl||typeof gl.invalidateFramebuffer!=='function')return
  const fb=framebuffer(renderer,target)
  if(!fb)return
  try{
    const current=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    renderer.state.bindFramebuffer(gl.FRAMEBUFFER,fb)
    gl.invalidateFramebuffer(gl.FRAMEBUFFER,colorAttachment)
    renderer.setRenderTarget(current,face,level)
  }catch{}
}

// Three layers of depth: still things, the same with leaves over them, and
// the live map with the moving actors drawn over a copy every frame.
export class ShadowCache{
  private still:T.WebGLRenderTarget|null=null
  private stillSpare:T.WebGLRenderTarget|null=null
  private leafy:T.WebGLRenderTarget|null=null
  private spare:T.WebGLRenderTarget|null=null
  private swaying:T.Mesh[]=[]
  private readonly hidden:T.Object3D[]=[]
  private readonly single:T.Light[]=[]
  private readonly rest:T.Light[]=[]
  private slice=-1
  private gaps=false
  private stillSlice=-1
  private stillGaps=false
  private hasStillPose=false
  private readonly stillPos=new T.Vector3()
  private readonly stillTarget=new T.Vector3()
  private readonly pendingTarget=new T.Vector3()
  private readonly savedPos=new T.Vector3()
  private readonly savedTarget=new T.Vector3()
  private lastMs=0
  private lastSwayRevision=NaN
  private lastSwayAt=-Infinity
  private lastActorAt=-Infinity
  actorInterval=device.mobile?mobileActorInterval:0
  nearRevision=-1
  // Spread static near-shadow rebuilds over 2 scissor-split frames during live play.
  gradualNear=false
  private readonly built=new T.Matrix4()
  private readonly sliceCam=new T.OrthographicCamera()
  private readonly collectSway=(o:T.Object3D)=>{
    if(sways(o)){o.layers.enable(swayLayer);this.swaying.push(o)}
  }
  dirty=true
  // The breeze moved: only the leaves need new depth.
  stirred=true
  // When reduced mode turns off leaf breeze, merge swaying canopies into `still`
  // to drop the extra leafy depth buffer, blit and scene traverse on rebuilds.
  private _reduced=false
  get reduced(){return this._reduced}
  set reduced(value:boolean){
    if(value===this._reduced)return
    this._reduced=value
    this.dirty=true
    this.stillSlice=-1
    this.lastSwayRevision=NaN
    if(value&&this.leafy){free(this.leafy);this.leafy=null}
  }
  takeMs(){
    const ms=this.lastMs
    this.lastMs=0
    return ms
  }
  get pending(){return this.stillSlice>=0}
  dispose(){
    free(this.still);free(this.stillSpare);free(this.leafy)
    this.still=this.stillSpare=this.leafy=null
    this.stillSlice=-1
    this.hasStillPose=false
    this.lastSwayRevision=NaN
    this.lastSwayAt=-Infinity
    this.lastActorAt=-Infinity
    this.dirty=true
  }
  // Runs inside Three's own shadow step, where the render state is valid.
  // Other lights and auxiliary views keep the stock path.
  install(renderer:T.WebGLRenderer,light:T.DirectionalLight,far:FarShadow,actors:T.Object3D[]){
    const shadowMap=renderer.shadowMap,base=shadowMap.render.bind(shadowMap)
    const actorSet=new Set(actors)
    shadowMap.render=(lights,scene,camera)=>{
      if(!shadowMap.enabled||!shadowMap.autoUpdate){base(lights,scene,camera);return}
      let hasNear=false,distant=false
      for(let i=0;i<lights.length;i++){
        const l=lights[i]
        if(l===light)hasNear=true
        if(l===far.light)distant=true
      }
      const near=hasNear&&light.shadow.needsUpdate
      // Full-screen passes come here with no lights. Free the spare only when
      // the distant shadow itself is off.
      if(!far.light.castShadow)this.dropSpare()
      const rest=this.rest
      rest.length=0
      for(let i=0;i<lights.length;i++){
        const l=lights[i]
        if(!(near&&l===light)&&!(distant&&l===far.light))rest.push(l)
      }
      if(rest.length){
        try{base(rest,scene,camera)}finally{rest.length=0}
      }
      if(distant||near){
        const t0=performance.now()
        if(distant)this.renderFar(renderer,base,scene,camera,far)
        if(near)this.render(renderer,base,scene,camera,light,actors,actorSet,this.nearRevision>=0?this.nearRevision:far.streamRevision)
        this.lastMs+=performance.now()-t0
      }
    }
  }
  private dropSpare(){
    free(this.spare)
    this.spare=null
    this.slice=-1
  }
  private renderLight(base:T.WebGLShadowMap['render'],light:T.DirectionalLight,scene:T.Scene,camera:T.Camera,cull=true,sliceHalf?:0|1){
    light.updateMatrixWorld()
    light.target.updateMatrixWorld()
    light.shadow.updateMatrices(light)
    this.single[0]=light
    try{
      if(cull){
        let cullCam:T.Camera=light.shadow.camera
        if(sliceHalf!==undefined){
          const src=light.shadow.camera,dst=this.sliceCam
          const splitX=src.left+(src.right-src.left)*((light.shadow.mapSize.x>>1)/light.shadow.mapSize.x)
          dst.left=sliceHalf===0?src.left:splitX
          dst.right=sliceHalf===0?splitX:src.right
          dst.top=src.top;dst.bottom=src.bottom;dst.near=src.near;dst.far=src.far
          dst.matrixWorldInverse.copy(src.matrixWorldInverse)
          dst.updateProjectionMatrix()
          cullCam=dst
        }
        withFrustumCull(cullCam,scene,()=>base(this.single,scene,camera))
      }
      else base(this.single,scene,camera)
    }finally{this.single.length=0}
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
        shadow.map??=shadowTarget(shadow.mapSize,far.depthType)
        this.renderLight(base,light,scene,camera)
        discardColor(renderer,shadow.map as T.WebGLRenderTarget)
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
    shadow.map=this.spare??=shadowTarget(shadow.mapSize,far.depthType)
    shadow.camera.layers.mask=far.slices[this.slice]
    if(this.slice)renderer.clear=noop
    shadow.needsUpdate=true
    try{
      this.renderLight(base,light,scene,camera)
      discardColor(renderer,this.spare)
    }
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
  private hide(o:T.Object3D){
    if(o.visible){o.visible=false;this.hidden.push(o)}
  }
  // Returns whether a mesh still waiting for its shader was left out. It
  // would lose its shadow until the next change, so the layer stays due.
  private draw(renderer:T.WebGLRenderer,base:T.WebGLShadowMap['render'],scene:T.Scene,camera:T.Camera,light:T.DirectionalLight,target:T.WebGLRenderTarget,over:boolean,cull=true,sliceHalf?:0|1){
    const {shadow}=light,live=shadow.map,clear=renderer.clear,incomplete=leftOut(renderer)
    shadow.map=target
    shadow.needsUpdate=true
    // Depth copied from the layer below must survive.
    if(over)renderer.clear=noop
    try{
      this.renderLight(base,light,scene,camera,cull,sliceHalf)
      discardColor(renderer,target)
    }
    finally{
      renderer.clear=clear
      shadow.map=live
      const hidden=this.hidden
      for(let i=0;i<hidden.length;i++)hidden[i].visible=true
      hidden.length=0
    }
    return incomplete()
  }
  private prepareStillHidden(scene:T.Scene,actors:T.Object3D[],streamRevision:number){
    if(this._reduced){
      for(let i=0;i<actors.length;i++)this.hide(actors[i])
      return
    }
    if(this.lastSwayRevision!==streamRevision){
      this.lastSwayRevision=streamRevision
      this.swaying.length=0
      scene.traverse(this.collectSway)
    }
    for(let i=0;i<actors.length;i++)this.hide(actors[i])
    for(let i=0;i<this.swaying.length;i++)this.hide(this.swaying[i])
  }
  private render(renderer:T.WebGLRenderer,base:T.WebGLShadowMap['render'],scene:T.Scene,camera:T.Camera,light:T.DirectionalLight,actors:T.Object3D[],actorSet:Set<T.Object3D>,streamRevision:number){
    const {shadow}=light,{mapSize}=shadow
    if(this.still&&(this.still.width!==mapSize.x||this.still.height!==mapSize.y))this.dispose()
    // Abort a pending 2-frame scissor split if the sun target jumped (teleport/cut).
    if(this.stillSlice>=0&&!this.pendingTarget.equals(light.target.position)){
      this.stillSlice=-1
      this.dirty=true
    }
    let rebuiltStill=false,usePreviousPose=false
    if(this.gradualNear&&this.still&&this.hasStillPose&&(this.dirty||this.stillSlice>=0)){
      if(this.dirty){
        this.stillSlice=0
        this.stillGaps=false
        this.dirty=false
        this.pendingTarget.copy(light.target.position)
      }
      const spare=this.stillSpare??=shadowTarget(mapSize)
      const half=mapSize.x>>1
      spare.scissorTest=true
      const halfIdx:0|1=this.stillSlice===0?0:1
      if(halfIdx===0)spare.scissor.set(0,0,half,mapSize.y)
      else spare.scissor.set(half,0,mapSize.x-half,mapSize.y)
      this.prepareStillHidden(scene,actors,streamRevision)
      try{
        // Clear only the active scissor half (over=false) and half-frustum cull
        // static subtrees on CPU so neither half carries stale depth or extra draws.
        this.stillGaps||=this.draw(renderer,base,scene,camera,light,spare,false,true,halfIdx)
      }finally{
        spare.scissorTest=false
      }
      if(this.stillSlice===0){
        this.stillSlice=1
        // Keep the previous completed static shadow and its exact light pose
        // aligned for this frame's actor pass and main camera draw.
        usePreviousPose=true
      }else{
        const prev=this.still
        this.still=spare
        this.stillSpare=prev
        this.stillSlice=-1
        this.stillPos.copy(light.position)
        this.stillTarget.copy(light.target.position)
        this.dirty=this.stillGaps
        this.stirred=!this._reduced
        rebuiltStill=true
      }
    }else if(this.dirty||!this.still){
      this.stillSlice=-1
      rebuiltStill=true
      this.still??=shadowTarget(mapSize)
      this.prepareStillHidden(scene,actors,streamRevision)
      this.dirty=this.draw(renderer,base,scene,camera,light,this.still,false)
      this.stillPos.copy(light.position)
      this.stillTarget.copy(light.target.position)
      this.hasStillPose=true
      this.stirred=!this._reduced
    }
    if(usePreviousPose){
      this.savedPos.copy(light.position)
      this.savedTarget.copy(light.target.position)
      light.position.copy(this.stillPos)
      light.target.position.copy(this.stillTarget)
    }
    try{
      let source=this.still!,swayRedrawn=false
      if(!this._reduced&&this.swaying.length){
        const freshLeafy=!this.leafy
        source=this.leafy??=shadowTarget(mapSize)
        if(this.stirred&&!usePreviousPose){
          const now=performance.now()
          if(!device.mobile||rebuiltStill||freshLeafy||now-this.lastSwayAt>=mobileSwayInterval){
            this.copy(renderer,this.still!,source)
            const {layers}=shadow.camera,mask=layers.mask
            layers.set(swayLayer)
            try{
              this.stirred=this.draw(renderer,base,scene,camera,light,source,true)
              if(!this.stirred){this.lastSwayAt=now;swayRedrawn=true}
            }finally{layers.mask=mask}
          }else{
            this.stirred=false
          }
        }
      }
      const freshLive=!shadow.map
      const live=(shadow.map??=shadowTarget(mapSize)) as T.WebGLRenderTarget
      const now=this.actorInterval>0?performance.now():0
      if(this.actorInterval>0&&this.gradualNear&&!rebuiltStill&&!swayRedrawn&&!freshLive&&!usePreviousPose&&now-this.lastActorAt<this.actorInterval){
        shadow.needsUpdate=false
        return
      }
      this.copy(renderer,source,live)
      const children=scene.children
      for(let i=0;i<children.length;i++){
        const o=children[i]
        if(!(o instanceof T.Light)&&!actorSet.has(o))this.hide(o)
      }
      // Non-actor static subtrees are already hidden; skip frustum cull walk.
      const actorIncomplete=this.draw(renderer,base,scene,camera,light,live,true,false)
      if(this.actorInterval>0&&!actorIncomplete)this.lastActorAt=now
    }finally{
      if(usePreviousPose){
        light.position.copy(this.savedPos)
        light.target.position.copy(this.savedTarget)
      }
    }
  }
  private copy(renderer:T.WebGLRenderer,from:T.WebGLRenderTarget,to:T.WebGLRenderTarget){
    renderer.initRenderTarget(to)
    const gl=renderer.getContext() as WebGL2RenderingContext,state=renderer.state
    const current=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    const {width:x,height:y}=from
    state.setScissorTest(false)
    state.buffers.depth.setMask(true)
    state.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer(renderer,from)!)
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,framebuffer(renderer,to)!)
    gl.blitFramebuffer(0,0,x,y,0,0,x,y,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
    state.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
    renderer.setRenderTarget(current,face,level)
  }
}

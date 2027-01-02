import * as T from 'three'

// Standard and high quality smooth edges in their own HDR target and only copy
// the result to the canvas. A smoothed canvas would hold four samples of
// colour and depth per pixel for that copy: up to 131 MB on a large screen.
// Views drawn straight to the screen, the low preset and the opening street,
// get the same four samples here, allocated only while they are used. A view
// short of time asks for two.
export class SmoothScreen{
  private target?:T.WebGLRenderTarget
  private readonly size=new T.Vector2()
  private readonly renderer:T.WebGLRenderer
  private readonly enabled:boolean
  constructor(renderer:T.WebGLRenderer,enabled:boolean){this.renderer=renderer;this.enabled=enabled}
  render(scene:T.Scene,camera:T.Camera,samples=4){
    const {renderer,size}=this
    if(!this.enabled){renderer.render(scene,camera);return}
    renderer.getDrawingBufferSize(size)
    const target=this.target??=this.create()
    // Three reads the count only when it allocates. Free the old buffers first;
    // the draw below fills the new ones before anything is copied to the screen.
    if(target.samples!==samples){
      target.dispose()
      target.samples=samples
    }
    target.setSize(size.x,size.y)
    renderer.setRenderTarget(target)
    try{renderer.render(scene,camera)}
    finally{renderer.setRenderTarget(null)}
    const gl=renderer.getContext() as WebGL2RenderingContext,{state}=renderer
    const {__webglFramebuffer}=renderer.properties.get(target) as {__webglFramebuffer:WebGLFramebuffer}
    state.setScissorTest(false)
    state.bindFramebuffer(gl.READ_FRAMEBUFFER,__webglFramebuffer)
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null)
    gl.blitFramebuffer(0,0,size.x,size.y,0,0,size.x,size.y,gl.COLOR_BUFFER_BIT,gl.NEAREST)
    state.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
  }
  release(){
    this.target?.dispose()
    this.target=undefined
  }
  private create(){
    const target=new T.WebGLRenderTarget(1,1,{samples:4,colorSpace:T.SRGBColorSpace,resolveDepthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    // The shader has already encoded the colours, as for the canvas.
    target.texture.internalFormat='RGBA8'
    // Three then tone maps and encodes as it does for the canvas, with the
    // same programs. It has no other switch for a plain target.
    return Object.assign(target,{isXRRenderTarget:true})
  }
}

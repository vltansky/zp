import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Hold a quarter-pixel pan constant while the lens samples opposite sides
// of the pixel. Both frames must read the same point in the history ramp.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {pixelResolve,reprojection,accumulate} from './src/temporalOptics.ts'
    const renderer=new T.WebGLRenderer()
    renderer.setSize(5,5)
    const scene=new T.Scene(),camera=new T.Camera()
    const data=new Uint8Array(100),image=new T.DataTexture(data,5,5)
    const ramp=new Uint8Array(100)
    for(let i=0;i<25;i++){
      ramp.fill(64+32*(i%5),4*i,4*i+3)
      ramp[i*4+3]=255
    }
    const history=new T.DataTexture(ramp,5,5)
    history.minFilter=history.magFilter=T.LinearFilter
    history.needsUpdate=true
    const jitter=new T.Vector2(),valid={value:false}
    const material=new T.ShaderMaterial({
      uniforms:{image:{value:image},history:{value:history},historyValid:valid,
        previousProjection:{value:new T.Matrix4()},previousView:{value:new T.Matrix4()},jitterUV:{value:jitter}},
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'uniform sampler2D image; const vec2 size=vec2(5.); const vec2 st=vec2(.5);'+
        pixelResolve+reprojection+accumulate+
        'void main(){vec3 lo,hi; vec3 c=resolvePixel(texture2D(image,st).rgb,lo,hi);'+
        'vec3 p=vec3(2.*(jitterUV+vec2(.25,0.)/size),-1.);gl_FragColor=accumulateHDR(c,p,.5,1.,lo,hi);}'
    })
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
    const gl=renderer.getContext()
    window.sample=(center,x,y,offset)=>{
      for(let i=0;i<25;i++)data.fill(i===12?center:i===11||i===13?x:y,i*4,i*4+4)
      image.needsUpdate=true
      valid.value=offset!==undefined
      jitter.x=(offset??0)/5
      renderer.render(scene,camera)
      const pixel=new Uint8Array(4)
      gl.readPixels(2,2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      return pixel[0]
    }
  `)
  const [bright,dark,wire,line,grain,left,right]=await page.evaluate(()=>[
    sample(255,0,0),sample(0,255,255),sample(255,0,255),sample(0,0,255),
    sample(128,125,125),sample(128,96,160,-.375),sample(128,96,160,.375)
  ])
  assert.deepEqual(errors,[])
  assert.ok(bright>=130&&bright<=150)
  assert.ok(dark>=105&&dark<=125)
  assert.deepEqual([wire,line,grain],[255,0,128])
  assert.ok(Math.abs(left-right)<=1&&left>=133&&left<=137,`pan: ${left}, ${right}`)
})

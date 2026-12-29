import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// A white stripe crossing the centre pixel. Move only its vehicle, then
// pan with it, keeping the same contrast and shutter for both exposures.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {temporalOptics,fullscreenVertex,reprojection,shutter} from './src/temporalOptics.ts'
    const renderer=new T.WebGLRenderer(),gl=renderer.getContext()
    renderer.setSize(1,1)
    const camera=new T.PerspectiveCamera(90,1,.1,100)
    const taa=temporalOptics(camera),scene=new T.Scene(),size=new T.Vector2(129,129)
    const data=new Uint8Array(129*4)
    for(let i=3;i<data.length;i+=4)data[i]=255
    data[64*4]=255
    const stripe=new T.DataTexture(data,129,1)
    stripe.needsUpdate=true
    const uniforms={...taa.uniforms,size:{value:size},resolved:{value:stripe},distanceToSurface:{value:6}}
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms,vertexShader:fullscreenVertex,
      fragmentShader:'varying vec2 st; uniform vec2 size; uniform float distanceToSurface;'+reprojection+shutter+
        'void main(){gl_FragColor=vec4(expose(vec3(0.,0.,-distanceToSurface),.9),1.);}'
    })))
    const car={},pixel=new Uint8Array(4)
    window.sample=(x,eye,depth=6,blur=true)=>{
      camera.position.x=eye
      taa.motion.start()
      taa.motion.track(car,new T.Matrix4().makeTranslation(x,-1,-6),6,2,1.6,1)
      taa.begin(size,{key:'street',seconds:1/60,blur,reduced:false})
      taa.uniforms.jitterUV.value.set(0,0)
      uniforms.distanceToSurface.value=depth
      renderer.render(scene,camera)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      taa.end()
      return pixel[0]
    }
  `)
  const [first,passing,following,wall,disabled]=await page.evaluate(()=>[
    sample(-.8,0),sample(0,0),sample(.8,.8),sample(0,.8,4),sample(.8,.8,6,false)
  ])
  assert.deepEqual(errors,[])
  assert.deepEqual([first,following,wall,disabled],[255,255,255,255])
  assert.ok(passing>100&&passing<230,'moving stripe should blur, measured '+passing)
})

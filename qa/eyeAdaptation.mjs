import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Run the production meter and wire shaders on a real WebGL context.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {eyeAdaptation,eyeSampler,exposeEye} from './src/eyeAdaptation.ts'
    import {wireMaterial,wireRows} from './src/thinWires.ts'
    const renderer=new T.WebGLRenderer(),camera=new T.Camera()
    const data=new Float32Array(4),image=new T.DataTexture(data,1,1,T.RGBAFormat,T.FloatType)
    const eye=eyeAdaptation(image)
    // Exposure in stops after the given number of frames, starting with a cut
    // only when the cut number changes.
    window.meter=(light,cut,frames,fps,darkness=0)=>{
      data.set([light,light,light,1]);image.needsUpdate=true
      let target
      for(let i=0;i<frames;i++){
        target=eye.begin(cut,1/fps,darkness)
        eye.render(renderer,camera,target)
      }
      const out=new Uint16Array(4)
      renderer.readRenderTargetPixels(target,0,0,1,1,out)
      renderer.setRenderTarget(null)
      return T.DataUtils.fromHalfFloat(out[0])
    }
    // Shade on the left, sun on the right, a hard edge between them. Returns the
    // stops that each column gains over the exposure of the whole frame.
    window.areas=(shade,sun,darkness=0)=>{
      const n=128,px=new Float32Array(n*n*4)
      for(let i=0;i<n*n;i++)px.fill(i%n<n/2?shade:sun,4*i,4*i+3)
      const image=new T.DataTexture(px,n,n,T.RGBAFormat,T.FloatType)
      image.needsUpdate=true
      const eye=eyeAdaptation(image),frame=eye.begin(1,1/60,darkness)
      eye.render(renderer,camera,frame)
      const out=new T.WebGLRenderTarget(n,1,{type:T.FloatType}),scene=new T.Scene()
      scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{image:{value:image},...eye.uniforms},depthTest:false,
        vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:eyeSampler+'uniform sampler2D image;varying vec2 st;void main(){vec3 was=textureLod(image,st,0.).rgb;gl_FragColor=vec4(was,1.);'+exposeEye+
          'gl_FragColor=vec4(log2(gl_FragColor.r/was.r)-texture2D(eyeExposure,vec2(.5)).r);}'})))
      renderer.setRenderTarget(out);renderer.render(scene,camera)
      const read=new Float32Array(4*n)
      renderer.readRenderTargetPixels(out,0,0,n,1,read)
      renderer.setRenderTarget(null)
      return Array.from({length:n},(_,i)=>read[4*i])
    }
    // A black wire on white, seen across 64 rows: darkness summed over a
    // column, and the number of columns in which the wire vanished.
    window.wire=(distance,shift)=>{
      const size=64,target=new T.WebGLRenderTarget(size,size)
      const view=new T.PerspectiveCamera(20,1,.1,500),scene=new T.Scene()
      scene.background=new T.Color(1,1,1)
      wireRows.value=size
      const mesh=new T.InstancedMesh(new T.BoxGeometry(),wireMaterial(new T.MeshStandardMaterial({color:0})),1)
      mesh.setMatrixAt(0,new T.Matrix4().compose(new T.Vector3(0,shift,-distance),
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2),new T.Vector3(.021,200,.021)))
      mesh.frustumCulled=false
      scene.add(mesh)
      renderer.setRenderTarget(target);renderer.render(scene,view)
      const px=new Uint8Array(size*size*4)
      renderer.readRenderTargetPixels(target,0,0,size,size,px)
      renderer.setRenderTarget(null);target.dispose()
      let gaps=0,dark=0,alpha=255,moment=0
      for(let x=0;x<size;x++){
        let column=0
        for(let y=0;y<size;y++){
          const i=(y*size+x)*4
          column+=1-px[i]/255
          moment+=(y+.5-size/2)*(1-px[i]/255)/size
          alpha=Math.min(alpha,px[i+3])
        }
        if(column<.01)gaps++
        dark+=column/size
      }
      return {gaps,dark,alpha,centre:moment/dark,expected:shift*size/(2*distance*Math.tan(Math.PI/18)),width:.021*size/(2*distance*Math.tan(Math.PI/18))}
    }
  `)
  const result=await page.evaluate(()=>{
    const bright=meter(6,1,1,60),dim=meter(.01,2,1,60)
    const night=meter(.01,3,1,60,1)
    // Same start, one second towards each end.
    meter(.01,4,1,60);const closed=meter(6,4,60,60)
    meter(6,5,1,60);const opened=meter(.01,5,60,60)
    // Six seconds at 1000 frames a second must still arrive.
    meter(6,6,1,60);const patient=meter(.01,6,6000,1000)
    const wires=[]
    for(const distance of [2,6,20,45])for(const shift of [0,.004,.011])wires.push({distance,...wire(distance,shift)})
    return {split:areas(.02,1.2),lamps:areas(.02,1.2,1),bright,dim,night,closed,opened,patient,wires}
  })
  const {split,lamps,...rest}=result
  console.log(JSON.stringify(rest),split.map(v=>v.toFixed(2)).join(' '))
  assert.deepEqual(errors,[])
  const near=(a,b,by=.002)=>assert.ok(Math.abs(a-b)<by,`${a} is not ${b}`)
  near(result.bright,-.5);near(result.dim,.7);near(result.night,0)
  near(result.closed,-.5+1.2*Math.exp(-2.4),.01)
  near(result.opened,.7-1.2*Math.exp(-1.1),.01)
  near(result.patient,.7-1.2*Math.exp(-6.6),.004)
  // Shade opens, sun closes a little, and neither changes towards the edge:
  // that change would be a halo.
  assert.ok(split[0]>.2&&split[0]<.7,`shade ${split[0]}`)
  assert.ok(split[127]<-.05&&split[127]>-.35,`sun ${split[127]}`)
  for(let i=0;i<64;i++){near(split[i],split[0],.03);near(split[127-i],split[127],.03)}
  for(const stops of lamps)near(stops,0)
  for(const w of result.wires){
    assert.equal(w.gaps,0,`wire broken at ${w.distance} m`)
    // The mask in alpha must stay an ordinary dry surface.
    assert.equal(w.alpha,255)
    // Under a pixel the line keeps the weight of the true wire.
    if(w.width<1){
      assert.ok(Math.abs(w.dark-w.width)<.01,JSON.stringify(w))
      // A thin span must follow fractional camera motion instead of snapping to a row.
      near(w.centre,w.expected,.035)
    }
  }
})
console.log('eye adaptation and wires ok')

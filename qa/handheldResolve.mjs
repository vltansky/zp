import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Exercise the production fragment function on known silhouettes without
// traffic or camera motion changing which side of an edge covers the pixel.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {handheldResolve} from './src/handheldResolve.ts'
    const renderer=new T.WebGLRenderer()
    renderer.setSize(3,3)
    const scene=new T.Scene(),camera=new T.Camera()
    const data=new Uint8Array(36)
    const image=new T.DataTexture(data,3,3)
    const material=new T.ShaderMaterial({
      uniforms:{image:{value:image},sharpness:{value:0}},
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'uniform sampler2D image,occlusion; const vec2 size=vec2(3.); const vec2 st=vec2(.5);'+handheldResolve+
        'void main(){gl_FragColor=vec4(smoothCorners(texture2D(image,st).rgb),1.);}'
    })
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
    const gl=renderer.getContext()
    window.sample=(cells,value=255)=>draw([...Array(9)].map((_,i)=>cells.includes(i)?value:0))
    window.draw=(levels,sharpness=0)=>{
      levels.forEach((v,i)=>data.fill(v,i*4,i*4+4))
      material.uniforms.sharpness.value=sharpness
      image.needsUpdate=true
      renderer.render(scene,camera)
      const pixel=new Uint8Array(4)
      gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      return pixel[0]
    }
  `)
  const [line,grain,...corners]=await page.evaluate(()=>[
    sample([0,3,6]),sample([1,3],1),
    ...[[1,3],[1,5],[7,3],[7,5]].map(pair=>sample(pair))
  ])
  assert.deepEqual(errors,[])
  assert.equal(line,0)
  assert.equal(grain,0)
  for(const v of corners)assert.ok(v>0&&v<64)

  // Sharpening a stretched picture: a soft edge gains contrast, a wire and the
  // sky beside it never pass their neighbours, and native size changes nothing.
  const row=(...v)=>[...v,...v,...v]
  const [native,soft,wire,beside,flat]=await page.evaluate(([edge,wire,beside,flat])=>[
    draw(edge),draw(edge,.34),draw(wire,.34),draw(beside,.34),draw(flat,.34)
  ],[row(40,100,200),row(200,20,200),row(20,200,200),row(90,90,90)])
  assert.equal(native,100)
  assert.ok(soft>=95&&soft<=98,`soft edge ${soft}`)
  assert.equal(wire,20)
  assert.equal(beside,200)
  assert.equal(flat,90)
  assert.deepEqual(errors,[])
})

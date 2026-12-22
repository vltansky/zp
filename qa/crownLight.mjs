import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Uniform leaves isolate the canopy lighting from painted shade in the
// species maps. Orthographic scale holds the pixel footprint constant.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {leaves} from './src/foliage.ts'
    import {canopyCards} from './src/crownGeometry.ts'
    const renderer=new T.WebGLRenderer()
    const camera=new T.OrthographicCamera(-.5,.5,.52,-.48,.1,200)
    const scene=new T.Scene()
    scene.add(new T.AmbientLight(0xffffff,2))
    const size=64
    renderer.setRenderTarget(new T.WebGLRenderTarget(size,size))
    function plain(r,g,b){
      const map=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1)
      map.needsUpdate=true
      return map
    }
    const color=plain(90,155,62),normal=plain(128,128,192)
    window.probe=leaves.map((m,i)=>{
      m.map=color
      const compile=m.onBeforeCompile
      m.onBeforeCompile=(shader,r)=>{
        compile(shader,r)
        shader.uniforms.crownNormal.value=normal
        shader.uniforms.leafNormal.value=normal
      }
      const tree=new T.InstancedMesh(canopyCards[i],m,1)
      scene.add(tree)
      const render=z=>{
        camera.position.z=z
        renderer.render(scene,camera)
        const pixels=new Uint8Array(4*size*size)
        renderer.readRenderTargetPixels(renderer.getRenderTarget(),0,0,size,size,pixels)
        return pixels
      }
      const near=render(40),at=render(110),far=render(145)
      scene.remove(tree)
      const base=canopyCards[i].attributes.position.getY(7)+.48
      const green=(t,dx=0)=>far[4*(Math.floor(size*(base+(1-base)*t))*size+size/2+dx)+1]
      const band=[-3,-2,-1,0,1,2,3].map(dx=>green(.5,dx))
      return {i,low:green(.18),high:green(.83),spread:Math.max(...band)-Math.min(...band),stable:at.every((v,n)=>v===far[n]),
        detail:near.some((v,n)=>v!==far[n])}
    })
  `,{query:'qa&reference'})
  const rows=await page.evaluate(()=>window.probe)
  assert.deepEqual(errors,[])
  assert.equal(rows.length,12)
  for(const {i,low,high,spread,stable,detail} of rows){
    assert.ok(low>0&&high>low*1.5,'lit crown '+i)
    assert.ok(spread<=1,'subpixel lobes remain on far crown '+i)
    assert.ok(stable,'far crown '+i)
    if(i<4)assert.ok(detail,'lobed crown '+i)
  }
  console.log(rows)
})

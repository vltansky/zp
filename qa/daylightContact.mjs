import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Hold the incident light fixed even at night to catch accidental dimming
// of artificial lights. The only occluders are the two baked masks.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {skyDay,skyLighting} from './src/skyLighting.ts'
    const renderer=new T.WebGLRenderer()
    renderer.setSize(4,4)
    renderer.shadowMap.enabled=true
    const sun=new T.DirectionalLight(0xffffff,2)
    sun.position.set(0,0,1)
    sun.shadow.mapSize.set(16,16)
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,300)
    const geometry=new T.PlaneGeometry(2,2)
    const sky=new T.Float32BufferAttribute(new Float32Array(12),3)
    geometry.setAttribute('skyLoss',sky)
    const mask=new T.DataTexture(new Uint8Array([255]),1,1,T.RedFormat)
    const material=new T.MeshStandardMaterial({aoMap:mask,roughness:1})
    material.onBeforeCompile=skyLighting
    const panel=new T.Mesh(geometry,material)
    panel.receiveShadow=true
    const scene=new T.Scene()
    const ambient=new T.AmbientLight(0xffffff,0)
    scene.add(panel,sun,ambient)
    const target=new T.WebGLRenderTarget(4,4)
    renderer.setRenderTarget(target)
    window.sample=(loss,contact,day=1,shadows=false,distance=2,indirect=false)=>{
      sun.intensity=indirect?0:2
      ambient.intensity=indirect?2:0
      camera.position.z=distance
      sun.castShadow=shadows
      skyDay.value=day
      sky.array.fill(loss)
      sky.needsUpdate=true
      mask.image.data[0]=Math.round((1-contact)*255)
      mask.needsUpdate=true
      renderer.render(scene,camera)
      const pixel=new Uint8Array(4)
      renderer.readRenderTargetPixels(target,2,2,1,1,pixel)
      return indirect?[...pixel.slice(0,3)]:pixel[0]
    }
  `)
  const values=await page.evaluate(()=>[
    sample(0,0),sample(0,.5),sample(.5,0),sample(.5,.5),
    sample(.5,.5,0),sample(.5,.5,1,false,210),sample(0,.5,1,true)
  ])
  const [clear,court,dark]=await page.evaluate(()=>[
    sample(0,0,1,false,2,true),sample(.5,0,1,false,2,true),sample(.5,0,0,false,2,true)
  ])
  assert.deepEqual(errors,[])
  assert.deepEqual(clear,dark)
  assert.ok(court[0]<court[1]&&court[1]<court[2]&&court[2]<clear[2])
  const [open,joint,shelter,both,night,far,mapped]=values
  assert.ok(open>100&&open<255)
  assert.ok(joint<shelter&&shelter<open)
  assert.equal(both,joint)
  assert.equal(night,open)
  assert.equal(far,open)
  assert.ok(mapped>joint&&mapped<open)
  console.log({open,joint,shelter,both,night,far,mapped,clear,court,dark})
})

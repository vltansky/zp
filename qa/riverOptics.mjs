import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'
await withBrowser(async browser=>{
  // Hold the wall at the same angular size beside the sun at both depths.
  // Then place it on the bank above a flat sheet with the river's HDR tag.
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {optics} from './src/optics.ts'
    const renderer=new T.WebGLRenderer()
    renderer.setSize(128,96)
    const gl=renderer.getContext(),cam=new T.PerspectiveCamera(65,4/3,.1,3000),scene=new T.Scene()
    const road={streetSky:null,lastSky:null,streetCenter:new T.Vector3(),lastCenter:new T.Vector3(),streetMix:1,streetReady:0}
    const render=optics(renderer,cam,scene,Object.fromEntries(Object.entries(road).map(([k,value])=>[k,{value}])))
    const wall=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x101010}))
    scene.add(wall)
    const sun={dir:new T.Vector3(.1,.05,-1).normalize(),color:new T.Color(1,1,1),rays:1,air:.001}
    window.measure=()=>{
      const brightness=[],reflection=[]
      for(const d of [5,50])for(const rays of [0,1]){
        wall.position.set(-d*.14,0,-d)
        wall.scale.set(d*.32,d,1)
        sun.rays=rays
        render.motion.start()
        render(2,0,false,sun,undefined,{key:String(d)+rays,seconds:1/60,blur:true,reduced:false})
        const pixel=new Uint8Array(4)
        gl.readPixels(62,48,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        brightness.push(pixel[0])
      }
      cam.position.y=1
      const water=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShaderMaterial({
        vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'void main(){gl_FragColor=vec4(.01,.04,.09,2.);}'
      }))
      water.rotation.x=-Math.PI/2
      scene.add(water)
      wall.position.set(0,2,-28)
      wall.scale.set(8,4,1)
      wall.material.color.setRGB(1,.08,.01)
      sun.rays=0
      for(const visible of [false,true]){
        wall.visible=visible
        render.motion.start()
        render(2,0,false,sun,undefined,{key:String(visible),seconds:1/60,blur:true,reduced:false})
        const pixels=new Uint8Array(128*48*4)
        gl.readPixels(0,0,128,48,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let red=0
        for(let i=0;i<pixels.length;i+=4)if(pixels[i]>pixels[i+2]+20)red++
        reflection.push(red)
      }
      return {brightness,reflection,error:gl.getError(),failed:renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).map(p=>p.diagnostics.fragmentShader.log)}
    }
  `)
  const {brightness,reflection,error,failed}=await page.evaluate(()=>window.measure())
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
  assert.equal(error,0)
  const [near,nearLit,far,farLit]=brightness
  assert.ok(nearLit>near&&farLit-far>nearLit-near,JSON.stringify(brightness))
  assert.equal(reflection[0],0)
  assert.ok(reflection[1]>20,JSON.stringify(reflection))
})

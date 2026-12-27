// Exercise the winter shaders at both particle budgets without streaming a district.
import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

await withBrowser(async browser=>{
  for(const mobile of [false,true]){
    const {page,errors}=await mount(browser,`
      import * as T from 'three'
      import './src/snowLay.ts'
      import {Snowfall} from './src/snowfall.ts'
      import {layoutSnow} from './src/snowCover.ts'
      import {nearbyRoofs} from './src/snowShelter.ts'
      import {settleWetness} from './src/wetness.ts'
      import {random} from './src/geography.ts'

      window.probe=()=>{
        const renderer=new T.WebGLRenderer(),scene=new T.Scene()
        const camera=new T.PerspectiveCamera(62,1,.05,50)
        renderer.setSize(256,256)
        const gl=renderer.getContext(),pixels=new Uint8Array(256*256*4)
        const snow=new Snowfall(random(7)),lamps=Array.from({length:4},()=>new T.PointLight())
        scene.add(snow.group)
        const roof={corners:[[-40,-40],[-40,40],[40,40],[40,-40]],floor:-40,roof:40}
        const rooms=new Map([[1,{shelters:[roof]}]])
        function render(weather,quality,inside=false){
          settleWetness(weather)
          layoutSnow(false,false,inside?nearbyRoofs(rooms,0,0):0)
          snow.frame(camera.position,12,1/60,quality,Number(weather==='Storm'),new T.Color(1,1,1),.5,lamps,false,62)
          renderer.render(scene,camera)
          gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          const {calls,points}=renderer.info.render
          return {calls,points,lit:pixels.some((v,i)=>i%4===0&&v>0)}
        }
        return [render('Rain',0),render('Storm',2),render('Storm',2,true),render('Clear',2)]
      }
    `,{query:'qa&season=winter&mobile='+Number(mobile)})
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    const result=await page.evaluate(()=>window.probe())
    assert.deepEqual(errors,[])
    const max=mobile?7600:20000
    assert.deepEqual(result,[
      {calls:1,points:mobile?2040:4250,lit:true},
      {calls:1,points:max,lit:true},
      {calls:1,points:max,lit:false},
      {calls:0,points:0,lit:false}
    ])
    await page.close()
  }
})

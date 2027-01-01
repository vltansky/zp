// Exercise the winter shaders at both particle budgets without streaming a district.
import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

await withBrowser(async browser=>{
  for(const mobile of [false,true]){
    const {page,errors}=await mount(browser,`
      import * as T from 'three'
      import './src/snowLay.ts'
      import {snowdrifts} from './src/snowdrifts.ts'
      import {Breath} from './src/breath.ts'
      import {Snowfall} from './src/snowfall.ts'
      import {layoutSnow} from './src/snowCover.ts'
      import {nearbyRoofs} from './src/snowShelter.ts'
      import {settleWetness} from './src/wetness.ts'
      import {random} from './src/geography.ts'

      import {terrain} from './src/surface.ts'
      import {terrainMesh} from './src/groundGrid.ts'

      window.probe=async()=>{
        const renderer=new T.WebGLRenderer(),scene=new T.Scene()
        const camera=new T.PerspectiveCamera(62,1,.05,50)
        renderer.setSize(256,256)
        const gl=renderer.getContext(),pixels=new Uint8Array(256*256*4)
        const snow=new Snowfall(random(7)),lamps=Array.from({length:4},()=>new T.PointLight())
        scene.add(snow.group)
        const roof={corners:[[-40,-40],[-40,40],[40,40],[40,-40]],floor:-40,roof:40}
        const rooms=new Map([[1,{shelters:[roof]}]])
        function render(weather,quality,inside=false,reduced=false){
          settleWetness(weather)
          layoutSnow(false,false,inside?nearbyRoofs(rooms,0,0):0,reduced)
          snow.frame(camera.position,12,1/60,quality,Number(weather==='Storm'),new T.Color(1,1,1),.5,lamps,false,62)
          renderer.render(scene,camera)
          gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          const {calls,points}=renderer.info.render
          return {calls,points,lit:pixels.some((v,i)=>i%4===0&&v>0)}
        }
        const powder=new Breath(),source={x:0,y:0,z:-3,yaw:0,key:{},warm:'drift',pace:.01}
        function dust(inside){
          scene.clear();scene.add(powder.group)
          layoutSnow(false,false,inside?nearbyRoofs(rooms,0,0):0)
          powder.frame(.01,1,[source]);powder.frame(.02,1,[source]);powder.frame(.4,1,[])
          renderer.render(scene,camera)
          gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return pixels.some((v,i)=>i%4===0&&v>0)
        }
        // Isolate a single open tile with no streets or piles. Its only
        // geometry is the shallow relief, which must also respect roofs.
        const empty={edges:[],items:[],details:[],walks:[],crossings:[],covers:[]}
        const drifts=snowdrifts({city:{bounds:[1025,1025,1151,1151]},at:()=>empty,near:()=>empty,
          wall:()=>false,wet:()=>false,ground:()=>0,height:()=>0},()=>false)
        drifts.frame({x:1088,z:1088},Infinity)
        const above=new T.OrthographicCamera(-64,64,64,-64,.1,90)
        above.position.set(1088,40,1088);above.lookAt(1088,0,1088)
        const tile=new Map([[1,{shelters:[{...roof,corners:[[1024,1024],[1152,1024],[1152,1152],[1024,1152]]}]}]])
        function relief(inside){
          scene.clear();scene.add(drifts.group,new T.AmbientLight(0xffffff,1))
          layoutSnow(false,false,inside?nearbyRoofs(tile,1088,1088):0)
          renderer.render(scene,above)
          gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return pixels.some((v,i)=>i%4===0&&v>0)
        }
        // Both terrain programs must coexist and honour the same roof mask.
        const canvas=document.createElement('canvas')
        canvas.getContext('2d').fillRect(0,0,canvas.width,canvas.height)
        const n=terrainMesh().getAttribute('uv').count
        async function ground(areas){
          const mesh=terrain({}, {i:8,j:8,areas,covers:[],water:[],walls:[]},2,{
            mask:await createImageBitmap(canvas),position:new Float32Array(n*3),
            normal:new Float32Array(n*3),pool:new Float32Array(n)})
          mesh.geometry=new T.PlaneGeometry(128,128).rotateX(-Math.PI/2).translate(1088,0,1088)
          mesh.geometry.setAttribute('pool',new T.BufferAttribute(new Float32Array(4),1))
          scene.clear()
          scene.fog=new T.FogExp2(0x99aacc,.001)
          scene.add(mesh,new T.AmbientLight(0xffffff,1),new T.DirectionalLight())
          function sample(inside){
            layoutSnow(false,false,inside?nearbyRoofs(tile,1088,1088):0)
            renderer.render(scene,above)
            gl.readPixels(128,128,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
            return pixels[0]
          }
          const open=sample(false)
          return [mesh.material.customProgramCacheKey(),open>0&&open!==sample(true)]
        }
        return [render('Rain',0),render('Storm',2),render('Storm',2,false,true),render('Storm',2),render('Storm',2,true),render('Clear',2),dust(false),dust(true),relief(false),relief(true),
          await ground([]),await ground([{type:'water'}])]
      }
    `,{query:'qa&season=winter&mobile='+Number(mobile)})
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    const result=await page.evaluate(()=>window.probe())
    assert.deepEqual(errors,[])
    const max=mobile?7600:13500
    assert.deepEqual(result,[
      {calls:1,points:mobile?2040:3400,lit:true},
      {calls:1,points:max,lit:true},
      {calls:1,points:mobile?2400:4000,lit:true},
      {calls:1,points:max,lit:true},
      {calls:1,points:max,lit:false},
      {calls:0,points:0,lit:false},true,false,true,false,
      ['ground-snow',true],['ground',true]
    ])
    await page.close()
  }
})

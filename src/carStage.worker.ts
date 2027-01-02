import * as T from 'three'
import {reflectCars} from './carFinish.ts'
import {paintCar} from './carPaint.ts'
import type {Ride} from './rides.ts'
import {showCar} from './showCar.ts'
import {showRide,type Shown} from './showRide.ts'
import sky from '../assets/sky.webp'
import type {Ask,Tell} from './carStage.ts'

// Draws the lobby's car away from the page, whose thread is busy with the city.
const post=(m:Tell)=>postMessage(m)
let stage:ReturnType<typeof build>|undefined

function build(canvas:OffscreenCanvas,phone:boolean,winter:boolean){
  // The car code draws plates and lamps on small canvases. Set after the
  // modules load, because many of them ask whether they run on a page.
  Object.assign(globalThis,{document:{createElement:()=>new OffscreenCanvas(1,1)}})
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  const scene=new T.Scene(),turntable=new T.Group(),camera=new T.PerspectiveCamera(17,2,.1,60)
  const sun=new T.DirectionalLight(0xfff0dc,3)
  sun.position.set(3.5,7,5)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(phone?1024:2048)
  sun.shadow.radius=4
  sun.shadow.bias=-.0004
  Object.assign(sun.shadow.camera,{left:-3.4,right:3.4,top:3.4,bottom:-3.4,near:1,far:18})
  const floor=new T.Mesh(new T.PlaneGeometry(14,14).rotateX(-Math.PI/2),new T.ShadowMaterial({opacity:.5}))
  floor.receiveShadow=true
  scene.add(sun,new T.HemisphereLight(0xcfdcec,0x5a544c,.45),floor,turntable)
  const lit=(async()=>{
    const image=await createImageBitmap(await (await fetch(sky)).blob(),{resizeWidth:1024,resizeHeight:512,imageOrientation:'flipY'})
    const panorama=new T.Texture(image)
    panorama.mapping=T.EquirectangularReflectionMapping
    panorama.colorSpace=T.SRGBColorSpace
    panorama.flipY=false
    panorama.needsUpdate=true
    const cube=new T.WebGLCubeRenderTarget(256).fromEquirectangularTexture(renderer,panorama)
    reflectCars({streetSky:{value:cube.texture},lastSky:{value:cube.texture},streetReady:{value:1},streetMix:{value:1}} as never)
    scene.environment=panorama
    scene.environmentIntensity=.5
  })().catch(error=>console.warn('Lobby sky',error))

  const cars=new Map<number|Ride,Promise<Shown>>()
  let shown:Shown|undefined,want:number|Ride=-1,yaw=0,tilt=0,idle=true,last=0,running=false,aspect=2
  function frame(){
    // The whole car stays in view at every angle: its half diagonal sideways, its roof and shadow upwards.
    const up=Math.tan(camera.fov*Math.PI/360),side=up*aspect
    const distance=Math.max(2.5/side,1.25/up)+1.2
    const rise=.2+tilt
    camera.position.set(Math.cos(.68)*distance*Math.cos(rise),.62+distance*Math.sin(rise),Math.sin(.68)*distance*Math.cos(rise))
    camera.lookAt(0,.62,0)
    turntable.rotation.y=-Math.PI/2+yaw
    renderer.render(scene,camera)
  }
  function tick(now:number){
    requestAnimationFrame(tick)
    // Half the frames are enough for a phone that is loading a city.
    if(phone&&now-last<30)return
    const step=Math.min(.1,(now-last)/1000)
    if(idle)yaw+=step*.16
    last=now
    shown?.tick?.(step,now/1000)
    if(shown)frame()
  }
  async function show(model:number|Ride,hex?:number,tuning=0){
    want=model
    let car=cars.get(model)
    if(!car)cars.set(model,car=(typeof model==='number'?showCar(model).then((group):Shown=>({group})):showRide(model,winter)).then(c=>{
      // Bodies of two skins, such as the 2109, darken their own bonnet at this shadow size.
      c.group.traverse(o=>{o.receiveShadow=false})
      return c
    }))
    try{
      const [ready]=await Promise.all([car,lit])
      if(want!==model)return
      if(typeof model==='number')paintCar(ready.group,hex,'',undefined,tuning)
      if(shown!==ready){
        if(shown)turntable.remove(shown.group)
        shown=ready
        turntable.add(ready.group)
        await renderer.compileAsync(scene,camera)
      }
      frame()
      if(!running){running=true;last=performance.now();requestAnimationFrame(tick)}
      // The page swaps its picture for the canvas now, so let the drawn frame reach the canvas first.
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(want===model)post({type:'shown',model})}))
    }catch(error){
      cars.delete(model)
      post({type:'failed',model,reason:String(error)})
    }
  }
  return {show,
    turn(x:number,y:number){idle=false;yaw+=x;tilt=Math.min(.75,Math.max(-.14,tilt+y))},
    rest(){idle=true},
    size(width:number,height:number,ratio:number){
      aspect=width/height
      renderer.setPixelRatio(ratio)
      renderer.setSize(width,height,false)
      camera.aspect=aspect
      camera.updateProjectionMatrix()
      if(shown)frame()
    }}
}

onmessage=({data}:MessageEvent<Ask>)=>{
  try{
    if(data.type==='start')stage=build(data.canvas,data.phone,data.winter)
    else if(data.type==='size')stage?.size(data.width,data.height,data.ratio)
    else if(data.type==='show')void stage?.show(data.model,data.hex,data.tuning)
    else if(data.type==='turn')stage?.turn(data.x,data.y)
    else stage?.rest()
  }catch(error){post({type:'failed',model:-1,reason:String(error)})}
}

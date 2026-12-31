import * as T from 'three'
import {garage} from '../src/garage.ts'
import {reflectCars} from '../src/carFinish.ts'
import {Atmosphere,skyReady} from '../src/light.ts'
import {colours,hexOf,paintCar} from '../src/carPaint.ts'

// Cut-out pictures of every car in every colour for the start lobby, on a clear
// ground that keeps only the shadow. Run with qa/lobbyCars.mjs.
const [width,height]=[1400,700]
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.setSize(width,height)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.88
const scene=new T.Scene()
await skyReady
const sky=new Atmosphere(scene,4096)
sky.hour=13.5;sky.set()
const floor=new T.Mesh(new T.PlaneGeometry(60,60).rotateX(-Math.PI/2),new T.ShadowMaterial({opacity:.5}))
floor.receiveShadow=true
scene.add(floor)
const flat=()=>0
const fleet=await garage()
const cube=new T.WebGLCubeRenderTarget(256).fromEquirectangularTexture(renderer,sky.sky)
reflectCars({streetSky:{value:cube.texture},lastSky:{value:cube.texture},streetReady:{value:1},streetMix:{value:1}} as never)
const camera=new T.PerspectiveCamera(17,width/height,.1,200)
camera.position.set(8.2,2.35,6.6);camera.lookAt(0,.62,0)
const waiting=()=>!(window as {carOcclusion?:{done?:boolean}}).carOcclusion?.done
sky.frame(new T.Vector3(),0,{world:{ground:flat,height:flat},drive:false,x:0,y:0,z:0,yaw:0} as never,0,[],0,true,true)
scene.background=null;scene.fog=null
function draw(model:number,colour:number){
  const car=fleet.choices[model]
  for(const c of fleet.choices)scene.remove(c)
  scene.add(car)
  car.rotation.y=-Math.PI/2
  paintCar(car,hexOf(colour))
  sky.sun.shadow.needsUpdate=true
  renderer.render(scene,camera);renderer.render(scene,camera)
  return canvas.toDataURL('image/png')
}
draw(0,0)
while(waiting())await new Promise(r=>setTimeout(r,200))
Object.assign(window,{lobbyCars:{count:fleet.choices.length,colours:colours.length+1,draw}})

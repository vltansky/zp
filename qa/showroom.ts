import * as T from 'three'
import {garage} from '../src/garage.ts'
import {walker} from '../src/walker.ts'
import {movingCars} from '../src/movingCars.ts'
import {fitDriver} from '../src/driverSeat.ts'
import {driveLights} from '../src/driveLights.ts'
import {cabinView} from '../src/cabinView.ts'
import {reflectCars} from '../src/carFinish.ts'
import {cars,type Parked} from '../src/vehicle.ts'
import {Atmosphere,skyReady} from '../src/light.ts'
import {lodReady} from '../src/vehicleLod.ts'
import type {Trams} from '../src/trams.ts'
import type {Motorist,Traffic} from '../src/traffic.ts'
import type {World} from '../src/geography.ts'
import {Batch} from '../src/streetBatch.ts'
import type {Player} from '../src/motion.ts'
import {RoadContact} from '../src/roadContact.ts'
import {hexOf,paintCar} from '../src/carPaint.ts'
import {vipBody} from '../src/vipBodies.ts'

// A plain lot with the game's own sun, sky, tone mapping and car finishes.
// Each view frames one car (or a row) so shape and material changes can be
// compared quickly without streaming the city. See qa/showroom.mjs.
//   ?mode=traffic|parked|player&model=0&variant=.5&view=front|rear|side|top|wheel
//   &hour=14&dist=6.2&row=1
//   &speed=60 rolls the cars in place at that many km/h (traffic and player);
//   a negative speed backs the player car up, lamps included
//   &cabin looks from the driver's seat (player)
//   &colour=8 paints the car, see carPaint.ts (player)
//   &page adds the street page's own contact decals under parked rows
const q=new URLSearchParams(location.search)
const mode=q.get('mode')??'traffic',model=+(q.get('model')??0)
const view=q.get('view')??'front',hour=+(q.get('hour')??14),row=q.has('row')
const dist=+(q.get('dist')??(row?14:view==='wheel'?2.1:6.2))
const speed=+(q.get('speed')??0)/3.6
// Middle of each `shape` band in movingCars.ts, one per traffic model.
const shapes:Record<number,number>={0:.1,1:.3,2:.5,3:.7,4:.8,5:.9,6:.96,7:.99,10:.77}

const canvas=document.querySelector('canvas')!
const renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setSize(innerWidth,innerHeight,false)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
const scene=new T.Scene()
await skyReady
const sky=new Atmosphere(scene,4096)
sky.hour=hour;sky.set()
const asphalt=new T.Mesh(new T.PlaneGeometry(220,220).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x5d5a55,roughness:.93}))
asphalt.receiveShadow=true
scene.add(asphalt)
const kerb=new T.Mesh(new T.BoxGeometry(220,.15,.3),new T.MeshStandardMaterial({color:0xb4b0a6,roughness:.85}))
kerb.position.set(0,.075,-4.6);kerb.receiveShadow=kerb.castShadow=true
scene.add(kerb)
for(let i=-10;i<=10;i++){
  const dash=new T.Mesh(new T.PlaneGeometry(3,.12).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0xd9d6cc,roughness:.8}))
  dash.position.set(i*6,.004,2.4);scene.add(dash)
}

const flat=()=>0
const world={ground:flat,height:flat} as unknown as World
const [fleet,people]=await Promise.all([garage(),walker(flat)])
await lodReady

// Reflection probe: the sky panorama converted to a cube, as if captured.
const cube=new T.WebGLCubeRenderTarget(256).fromEquirectangularTexture(renderer,sky.sky)
reflectCars({streetSky:{value:cube.texture},lastSky:{value:cube.texture},streetReady:{value:1},streetMix:{value:1}} as never)

const camera=new T.PerspectiveCamera(+(q.get('fov')??50),innerWidth/innerHeight,.1,600)
const target=new T.Vector3(0,.7,0)
const angles:Record<string,[number,number]>={front:[.62,.16],rear:[2.55,.16],side:[Math.PI/2,.05],top:[.85,.75],wheel:[1.45,.03],nose:[0,.08],tail:[Math.PI,.08]}
const [az,el]=angles[view]??angles.front
camera.position.set(Math.cos(az)*dist*Math.cos(el),.7+Math.sin(el)*dist+.6,Math.sin(az)*dist*Math.cos(el)).add(target)
if(view==='wheel'){target.set(1.34,.32,.85);camera.position.set(1.34+Math.cos(az)*.2,.45,.85+dist)}
camera.lookAt(target)

// Forward is +X in car poses, so a heading of 0 faces the front views.
const traffic={cars:[] as Motorist[]} as unknown as Traffic
if(mode==='traffic'){
  const list=row?Object.keys(shapes).map(Number):[model]
  traffic.cars=list.map((k,i)=>({x:row?(i-(list.length-1)/2)*5.4:0,z:row?(i%2?-1.8:1.8):0,u:1,v:0,shape:shapes[k],paint:(k*.137+.05)%1,
    metres:0,speed,braking:q.has('brake'),curvature:0,sweep:0}) as unknown as Motorist)
}else if(mode==='parked'){
  // Rows draw through the traffic pools, as on a city page.
  const n=row?8:1,list:Parked[]=[]
  for(let i=0;i<n;i++)list.push([row?(i-3.5)*2.6:0,0,0,row?Math.PI/2:0,0,(i*.137+model*.11)%1,0,row?i/n:+(q.get('variant')??.5)])
  scene.add(cars(list))
  if(q.has('page')){
    // The same decals street.ts stamps for a courtyard row (c.parked).
    const page=new Batch(flat)
    for(const [x,y,z,yaw] of list){
      page.shadow(x,y-.02,z,5.92,3.23,yaw)
      for(const offset of [-1.37,1.37])page.shadow(x+Math.cos(yaw)*offset,y-.02,z-Math.sin(yaw)*offset,2.26,2.94,yaw)
    }
    scene.add(page.finish(true))
  }
}else if(speed){
  // Drive the garage frame in place so the wheels roll as in the game.
  const p={model,x:0,y:0,z:0,yaw:Math.PI/2,drive:true,speed,handbrake:false,braking:false,dive:0,lean:0,steer:0,tank:{boost:0},roadContact:new RoadContact()} as unknown as Player
  scene.add(fleet.car)
  let last=performance.now()
  addEventListener('frame',()=>{
    const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now
    p.model=model;fleet.frame(p,true,dt,flat)
  })
}else if(mode==='vip'){
  const car=await vipBody(q.get('car')==='audi'?15:14)
  paintCar(car,q.get('hex')?parseInt(q.get('hex')!,16):0x8d9196)
  car.rotation.y=-Math.PI/2
  scene.add(car)
  // &brake and &back light the lenses, &hour=22 the head and tail lamps.
  const lights=driveLights()
  const driver={model:q.get('car')==='audi'?8:7,x:0,y:0,z:0,yaw:Math.PI/2,speed:q.has('back')?-1:0,braking:q.has('brake'),dive:0,lean:0} as unknown as Player
  addEventListener('frame',()=>lights.frame(driver,0,0))
  scene.add(lights.group)
}else{
  const car=fleet.choices[model]
  paintCar(car,hexOf(+(q.get('colour')??0)))
  car.rotation.y=-Math.PI/2
  scene.add(car)
}
if(speed&&mode==='traffic'){
  let last=performance.now()
  addEventListener('frame',()=>{
    const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now
    for(const car of traffic.cars)car.metres+=speed*dt
  })
}

if(mode!=='player'&&mode!=='vip'){
  // Fleet construction needs the real tram body even on a showroom floor without tracks.
  const trams={trams:[]} as unknown as Trams
  const moving=movingCars(world,traffic,fleet.classic,people.riders,fleet.models,fleet.aveo,fleet.buses,flat,trams,fleet.tram)
  scene.add(moving.group)
  // Distance tiers follow the camera as in the game: dist>35 and >86.
  addEventListener('frame',()=>moving.update(camera))
}
// As in main.ts: seat the driver only after traffic has snapshotted the fleet.
fitDriver(fleet.choices,people.riders)
// &cabin sits the camera behind the wheel, with the dashboard of that model.
if(mode==='player'&&q.has('cabin')){
  const probe={value:cube.texture}
  const drive=cabinView(fleet.choices,{streetSky:probe,lastSky:probe,streetMix:{value:1},streetReady:{value:0}} as unknown as Parameters<typeof cabinView>[1],false,renderer)
  if(!q.has('nohands'))drive.hands(people)
  // &steer turns the wheel, &look and &tilt the driver's head, &lean rolls the car in a bend.
  const lean=+(q.get('lean')??0)
  if(lean)fleet.choices[model].rotation.z=lean
  const p={model,coat:+(q.get('colour')??0),drive:true,speed:speed||40/3.6,lean,roadContact:{suspension:{roll:0},rain:{sweep:0}},steer:+(q.get('steer')??0),view:+(q.get('look')??0),pitch:+(q.get('tilt')??0),gear:3,shiftTime:0,handbrake:q.has('lever'),tank:{boost:0}} as unknown as Player
  // A script can change the player, such as gear, and the seconds of each frame.
  const hand=Object.assign(window,{showroomPlayer:p,showroomStep:1})
  addEventListener('frame',()=>drive(p,camera,sky,hand.showroomStep,performance.now()/1000,true))
}

sky.frame(new T.Vector3(),0,{world,drive:false,x:0,y:0,z:0,yaw:0} as never,0,[],0,true,true)
let frames=0
function loop(){
  dispatchEvent(new Event('frame'))
  sky.sun.shadow.needsUpdate=true
  // A script can put the camera anywhere: x,y,z, target x,y,z and lens.
  const eye=(window as {showroomEye?:number[]}).showroomEye
  if(eye){
    camera.position.set(eye[0],eye[1],eye[2]);camera.lookAt(eye[3],eye[4],eye[5])
    camera.fov=eye[6];camera.updateProjectionMatrix()
  }
  renderer.render(scene,camera)
  if(++frames===6)Object.assign(window,{showroomReady:true,showroomInfo:renderer.info.render,showroomScene:scene})
  requestAnimationFrame(loop)
}
loop()

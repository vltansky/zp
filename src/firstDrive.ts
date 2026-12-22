import {device} from './deviceProfile.ts'
import {pedals} from './controlIcons.ts'
import * as T from 'three'
import {World} from './geography.ts'
import {Player} from './motion.ts'
import {Thumb,keyDrive,touchMode} from './joystick.ts'
import {loadModel} from './models.ts'
import tavria from '../assets/tavria.glb'
import {arrivalCamera} from './arrivalCamera.ts'
import {menuReady} from './menu.ts'
import {progress,startup,land,type openingInput} from './startup.ts'
import {openingStreet,streetTextures} from './openingStreet.ts'
import type {City} from './types.ts'

function release(scene:T.Object3D,shared:T.Texture[]=[]){
  const textures=new Set<T.Texture>()
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    if(o instanceof T.InstancedMesh)o.dispose()
    o.geometry.dispose()
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(m.map&&!shared.includes(m.map))textures.add(m.map)
      m.dispose()
    }
  })
  for(const texture of textures)texture.dispose()
}

export async function firstDrive(bytes:Uint8Array<ArrayBuffer>,early:ReturnType<typeof openingInput>,loadSurvey:()=>void){
  const map=new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')))
  const [city,{scene:car},textures]=await Promise.all([map.json() as Promise<City>,loadModel(tavria),streetTextures()])
  progress(75)
  const world=new World(city),player=new Player(world),place=world.city.places[0]
  player.place(place)
  if(!player.toggle('opening'))throw Error('No opening lane')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.1,220)
  scene.background=textures.sky
  scene.fog=new T.Fog(0xd2ccbf,38,176)
  const sun=new T.DirectionalLight(0xffe0ae,2.1)
  sun.position.set(4,6,1)
  scene.add(new T.HemisphereLight(0xfff9ee,0xcdbda6,1.8),sun)
  const vehicle=new T.Group(),bounds=new T.Box3().setFromObject(car,true)
  const scale=3.71/(bounds.max.z-bounds.min.z)
  const center=bounds.getCenter(new T.Vector3())
  car.scale.multiplyScalar(scale)
  car.position.sub(center.setY(bounds.min.y).multiplyScalar(scale))
  // Rotate about the centred car, not the exporter's offset origin.
  const chassis=new T.Group()
  chassis.add(car)
  chassis.rotation.set(.007,-.023,-.032)
  const shade=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x241e1b,transparent:true,opacity:.42}))
  shade.scale.set(.98,1.93,1)
  shade.rotation.x=-Math.PI/2
  vehicle.add(chassis,shade)
  scene.add(vehicle)
  const renderer=new T.WebGLRenderer({antialias:device.antialias})
  const canvas=renderer.domElement
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%'
  const hud=document.createElement('div')
  hud.id='driveStart'
  hud.innerHTML=`<div id="stick"><div id="base"><div id="knob"></div></div></div>
    <div id="pad">${pedals()}</div>
    <output></output>`
  hud.prepend(canvas)
  const meter=document.createElement('div')
  meter.id='cityProgress'
  const nitro=hud.querySelector('#Nitro')!
  const speed=hud.querySelector('output')!,stick=hud.querySelector<HTMLElement>('#stick')!
  const base=stick.querySelector<HTMLElement>('#base')!,knob=stick.querySelector<HTMLElement>('#knob')!
  const touch=touchMode(location.search,matchMedia('(pointer:coarse)').matches,navigator.maxTouchPoints,matchMedia('(hover:hover)').matches)
  stick.hidden=hud.querySelector<HTMLElement>('#pad')!.hidden=!touch
  const {keys}=early
  const thumb=new Thumb(),held=new Map<number,string>()
  const input=new AbortController(),{signal}=input
  const clear=()=>{held.clear();thumb.reset();base.style.left=base.style.bottom=''}
  window.addEventListener('blur',clear,{signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()},{signal})
  hud.onpointerdown=e=>{
    const button=(e.target as Element).closest('button')
    if(button&&button.id)held.set(e.pointerId,button.id)
    else if(stick.contains(e.target as Node)&&thumb.down(e.pointerId,e.clientX,e.clientY)){
      base.style.left=e.clientX-base.offsetWidth/2+'px'
      base.style.bottom=innerHeight-e.clientY-base.offsetHeight/2+'px'
    }else return
    hud.setPointerCapture(e.pointerId)
  }
  hud.onpointermove=e=>{
    thumb.move(e.pointerId,e.clientX,e.clientY,base.offsetWidth/2)
  }
  hud.onpointerup=hud.onpointercancel=hud.onlostpointercapture=e=>{
    held.delete(e.pointerId)
    if(thumb.up(e.pointerId))base.style.left=base.style.bottom=''
  }
  const shot=arrivalCamera(!early.skipped)
  let revealed=false
  let trees:ReturnType<typeof openingStreet>|undefined
  let district=new T.Group(),cx=Infinity,cz=Infinity
  // Keep polling controls and physics, but let the compositor retain the
  // last street image when the driver parks during the city download.
  const previousEye=new T.Matrix4(),previousCar=new T.Matrix4(),previousBody=new T.Matrix4()
  let last=performance.now(),frame=0
  function render(now:number){
    const dt=Math.max(0,Math.min(.1,(now-last)/1000))
    last=now
    const p=player
    if(revealed){
      const active=new Set(held.values())
      base.classList.toggle('held',thumb.id!==undefined)
      const keyboard=keyDrive(keys),pedal=active.has('Nitro'),boost=pedal||keyboard.fast
      p.rear=keys.has('KeyQ')
      nitro.classList.toggle('on',boost)
      const {f,s}=thumb.drive(keyboard,pedal)
      const n=Math.ceil(dt/.02)
      for(let i=0;i<n;i++)p.tick(dt/n,f,s,boost,active.has('Space')||keys.has('Space'),false)
    }
    if(Math.abs(cx-p.x)>80||Math.abs(cz-p.z)>80){
      scene.remove(district);release(district,Object.values(textures))
      district=new T.Group()
      trees=openingStreet(district,world,cx=p.x,cz=p.z,textures)
      scene.add(district)
    }
    const resized=canvas.width!==innerWidth||canvas.height!==innerHeight
    if(resized){
      renderer.setSize(innerWidth,innerHeight,false)
      camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    }
    const dx=Math.sin(p.yaw),dz=-Math.cos(p.yaw)
    vehicle.position.set(p.x,p.y+.17,p.z)
    const slope=Math.atan((world.height(p.x+dx,p.z+dz)-world.height(p.x-dx,p.z-dz))/2)
    vehicle.rotation.set(slope,-p.yaw,0,'YXZ')
    chassis.rotation.set(.007+p.dive,-.023,-.032+p.lean)
    const direction=p.rear?-1:1
    camera.position.set(p.x-6*dx*direction,p.y+3,p.z-6*dz*direction)
    camera.lookAt(p.x+5*dx*direction,p.y+.8,p.z+5*dz*direction)
    shot.frame(camera,p,revealed?dt:0)
    // Keep leaf cards edge-on to the camera out of the overhead view.
    const overhead=camera.position.y-p.y>16
    for(const mesh of trees?.upright??[])mesh.visible=!overhead
    for(const mesh of trees?.canopy??[])mesh.visible=overhead
    // Sample a matching angular span of the panorama on narrow phones.
    const span=Math.atan(camera.aspect*Math.tan(camera.fov*Math.PI/360))/Math.PI
    textures.sky.repeat.set(span,.32)
    textures.sky.offset.set(.58+p.yaw/(2*Math.PI)-span/2,.29)
    const [left,top,right,bottom]=city.bounds
    const edge=Math.min(p.x-left,right-p.x,p.z-top,bottom-p.z)
    speed.value=edge<15?'Межа району':String(Math.round(Math.abs(p.speed)*3.6))
    knob.style.transform='translate('+thumb.offset[0]+'px,'+thumb.offset[1]+'px)'
    camera.updateMatrix();vehicle.updateMatrix();chassis.updateMatrix()
    if(resized||!previousEye.equals(camera.matrix)||!previousCar.equals(vehicle.matrix)||!previousBody.equals(chassis.matrix)){
      renderer.render(scene,camera)
      previousEye.copy(camera.matrix);previousCar.copy(vehicle.matrix);previousBody.copy(chassis.matrix)
    }
    frame=requestAnimationFrame(render)
  }
  const stop=()=>{
    cancelAnimationFrame(frame);input.abort();early.stop();shot.stop()
    hud.onpointerdown=hud.onpointermove=hud.onpointerup=hud.onpointercancel=hud.onlostpointercapture=null
    hud.style.pointerEvents='none'
  }
  const finish=()=>{
    stop()
    hud.remove();meter.remove()
    if(scene.background instanceof T.Texture)scene.background.dispose()
    release(scene);renderer.dispose()
  }
  try{render(last)}catch(error){finish();throw error}
  progress(100)
  loadSurvey()
  await land()
  revealed=true
  last=performance.now()
  startup.drive={player,thumb,held,keys,stop,finish}
  document.body.classList.toggle('touchUi',touch)
  hud.append(meter)
  document.body.append(hud)
  menuReady(early.skipped)
  progress(1)
}

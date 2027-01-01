import {tr} from './i18n.ts'
import {telemetry} from './telemetry.ts'
import {KeyboardDrive} from './keyboardDrive.ts'
import {SpeedView,steadyChase} from './speedView.ts'
import {prepareWorld} from './startupWorld.ts'
import {arrivalFraming} from './arrivalFraming.ts'
import {arrivalCamera} from './arrivalCamera.ts'
import {completeWarmup} from './warmScene.ts'
import type {Survey} from './streamSurvey.ts'
import type {GroundQueue} from './groundQueue.ts'
import {lostContext} from './contextLoss.ts'
import {streetRenderer} from './streetRenderer.ts'
import {dressVehicle} from './openingVehicle.ts'
import {openingPacks} from './openingPacks.ts'
import {openingTraffic} from './openingTraffic.ts'
import {device,pixelRatio} from './deviceProfile.ts'
import {cacheArrayUniforms} from './uniformCache.ts'
import {button,pedals,pedalLayout,slidePedal} from './controlIcons.ts'
import * as T from 'three'
import {World} from './geography.ts'
import {Player} from './motion.ts'
import {driftBrake,Thumb,keyDrive,touchMode} from './joystick.ts'
import {savedSplitPedals,savedSteering} from './steeringSensitivity.ts'
import {touchGuard} from './touchGuard.ts'
import {loadOpeningCar} from './models.ts'
import tavria from '../assets/tavria.glb'
import {menuReady} from './menu.ts'
import {land,progress,startup,type openingInput} from './startup.ts'
import {openingStreet,streetTextures} from './openingStreet.ts'

function release(scene:T.Object3D,shared:T.Texture[]=[]){
  const textures=new Set<T.Texture>()
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    if(o instanceof T.InstancedMesh)o.dispose()
    o.geometry.dispose()
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      // A shared renderer outlives the street. Release every material
      // map, keeping the district's reusable atlases until final teardown.
      for(const value of Object.values(m)){
        if(value instanceof T.Texture&&!shared.includes(value))textures.add(value)
      }
      m.dispose()
    }
  })
  for(const texture of textures)texture.dispose()
}

type DistrictStart=typeof import('./aprilDrive.ts') & {ground:GroundQueue;walking:boolean}
export async function firstDrive(city:Survey,early:ReturnType<typeof openingInput>,prepareCity:()=>Promise<unknown>,local?:DistrictStart){
  const walking=local?.walking??false
  // Build the district while the model and its textures decode.
  const assets=Promise.all([walking?{scene:new T.Group()}:loadOpeningCar(tavria),local?undefined:streetTextures()])
  void assets.catch(()=>{}) // awaited after the map, including early rejection
  progress(75)
  let world=new World(city)
  const packs=openingPacks(city),player=new Player(world),place=world.city.places[0]
  player.sport=player.natural=true
  const view=local?.walking?local.placeWalker(player,place):undefined
  if(!walking){
    player.place(place)
    if(!player.toggle('opening'))throw Error('No opening lane')
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(view?.fov??62,1,.1,walking?1580:370)
  const area=await local?.prepare(scene,camera,player,local.ground,city.green2016)
  const [{scene:car},textures]=await assets.catch(error=>{
    area?.dispose()
    area?.renderer.dispose()
    throw error
  })
  if(textures){
    scene.background=textures.sky
    scene.fog=new T.Fog(0xd4d9dd,46,207)
    const sun=new T.DirectionalLight(0xffe0ae,2.1)
    sun.position.set(4,6,1)
    scene.add(new T.HemisphereLight(0xfff9ee,0xcdbda6,1.8),sun)
  }
  const vehicle=new T.Group(),chassis=new T.Group()
  if(!walking){
    chassis.add(car)
    vehicle.add(chassis)
    dressVehicle(car,vehicle,area?.sky??textures!.sky)
    scene.add(vehicle)
  }
  const actors=new T.Group()
  scene.add(actors)
  const obstacle=player.obstacle
  if(player.drive)player.protection.spawn()
  let actorsView=openingTraffic(actors,world,player)
  if(walking){
    const cars=player.obstacle
    player.obstacle=(x,z,r,moving,climb)=>obstacle(x,z,r,moving,climb)||cars(x,z,r,moving)
  }
  const renderer=area?.renderer??(device.mobile?new T.WebGLRenderer({
    canvas:document.querySelector<HTMLCanvasElement>('#game')!,antialias:device.antialias,powerPreference:'high-performance'
  }):new T.WebGLRenderer({antialias:device.antialias}))
  if(!area){
    cacheArrayUniforms(renderer.getContext() as WebGL2RenderingContext)
    const pv=renderer.getContext().getExtension('WEBGL_provoking_vertex')
    pv?.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL)
  }
  const canvas=renderer.domElement
  if(!area&&!device.mobile)canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%'
  const hud=document.createElement('div')
  hud.id='driveStart'
  hud.innerHTML=`<div id="stick"><div id="base"><div id="knob"></div></div></div>
    <div id="pad" class="${walking?'':'pedals'}">${walking?button('Space','jump',tr('Стрибок')):pedals()}</div>
    <output></output>`
  const shared=area||device.mobile?streetRenderer(renderer,scene,camera,hud,lostContext(canvas),!!area):undefined
  if(!shared)hud.prepend(canvas)
  const meter=document.createElement('div')
  meter.id='cityProgress'
  const nitro=hud.querySelector('#Nitro')!
  const buttons=hud.querySelectorAll('button')
  const speed=hud.querySelector('output')!,stick=hud.querySelector<HTMLElement>('#stick')!
  const base=stick.querySelector<HTMLElement>('#base')!,knob=stick.querySelector<HTMLElement>('#knob')!
  speed.hidden=walking
  let look:PointerEvent|undefined
  let lens=view?.fov??62
  const touch=touchMode(location.search,matchMedia('(pointer:coarse)').matches,navigator.maxTouchPoints,matchMedia('(hover:hover)').matches)
  const speedView=new SpeedView()
  const dynamicChase=!touch&&!walking&&!steadyChase()&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  stick.hidden=hud.querySelector<HTMLElement>('#pad')!.hidden=!touch
  const {keys}=early,timing=new KeyboardDrive()
  const thumb=new Thumb(savedSteering(),savedSplitPedals()),held=new Map<number,string>()
  if(touch&&!walking)pedalLayout(hud.querySelector<HTMLElement>('#pad')!,thumb.splitPedals)
  const input=new AbortController(),{signal}=input
  if(touch)touchGuard([stick,canvas,hud.querySelector<HTMLElement>('#pad')!],()=>thumb.id!==undefined,signal)
  const clear=()=>{look=undefined;held.clear();thumb.reset();base.style.left=base.style.bottom=''}
  window.addEventListener('blur',clear,{signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()},{signal})
  hud.onpointerdown=e=>{
    const button=(e.target as Element).closest('button')
    if(button&&button.id)held.set(e.pointerId,button.id)
    else if(stick.contains(e.target as Node)&&thumb.down(e.pointerId,e.clientX,e.clientY)){
      base.style.left=e.clientX-base.offsetWidth/2+'px'
      base.style.bottom=innerHeight-e.clientY-base.offsetHeight/2+'px'
    }else if(walking&&!look)look=e
    else return
    hud.setPointerCapture(e.pointerId)
  }
  hud.onpointermove=e=>{
    const next=player.drive&&slidePedal(e,held.get(e.pointerId))
    if(next)held.set(e.pointerId,next)
    if(look?.pointerId===e.pointerId){
      player.yaw+=(e.clientX-look.clientX)*.005
      player.pitch=Math.max(-1.37,Math.min(1.41,player.pitch+(e.clientY-look.clientY)*.005))
      look=e
    }
    thumb.move(e.pointerId,e.clientX,e.clientY,base.offsetWidth/2)
  }
  hud.onpointerup=hud.onpointercancel=hud.onlostpointercapture=e=>{
    if(look?.pointerId===e.pointerId)look=undefined
    held.delete(e.pointerId)
    if(thumb.up(e.pointerId))base.style.left=base.style.bottom=''
  }
  // The mobile street only extends 210 m. Aim down before the live frame
  // so the wide portrait lens cannot see past the edge of its ground mesh.
  const shot=arrivalCamera(!!window.zpArrival&&!area&&player.drive,undefined,arrivalFraming.streetTilt)
  let revealed=false
  let trees:ReturnType<typeof openingStreet>|undefined
  let district=new T.Group(),cx=Infinity,cz=Infinity
  // Keep polling input every frame. Limit traffic-only redraws when parked.
  // Chassis springs converge asymptotically. Ignore subpixel changes once
  // parked, especially on software GL where one redraw can take seconds.
  const changed=(old:T.Matrix4,current:T.Matrix4)=>old.elements.some((v,i)=>Math.abs(v-current.elements[i])>.0001)
  const previousEye=new T.Matrix4(),previousCar=new T.Matrix4(),previousBody=new T.Matrix4()
  const startX=player.x,startZ=player.z
  let measuringWalk=walking
  let last=performance.now(),lastCamera=last,frame=0,lastDraw=-Infinity,spareFrames=0
  function render(now:number){
    if(shared?.lost())return
    const dt=Math.max(0,Math.min(.1,(now-last)/1000))
    last=now

    const p=player
    const next=revealed?packs.update(p):undefined
    if(next){
      // Publish the new collision graph, meshes and safe bounds together.
      // Keep the player object so held input and the final handoff survive.
      world=p.world=next
      release(actors);actors.clear()
      actorsView=openingTraffic(actors,world,p,actorsView.traffic)
      cx=Infinity
    }
    if(revealed){
      const x=p.x,z=p.z
      const active=new Set(held.values())
      base.classList.toggle('held',thumb.id!==undefined)
      const keyboard=keyDrive(keys),pedal=active.has('Nitro'),boost=pedal||keyboard.fast
      p.rear=keys.has('KeyQ')
      nitro?.classList.toggle('on',boost)
      for(const b of buttons)b.classList.toggle('pressed',active.has(b.id))
      const {f,s}=p.drive?thumb.drive(keyboard,pedal,p.speed,p.sport,p.side,active):thumb.walk(keyboard)
      p.updateGhost(now,!!(f||s||boost||active.has('Space')||keys.has('Space')))
      if(!touch&&p.drive){
        timing.frame(p,keys,now,dt,(step,gas,turn,fast,brake)=>{p.tick(step,gas,turn,fast,brake,false)})
      }else{
        const n=Math.ceil(dt/.01)
        for(let i=0;i<n;i++)p.tick(dt/n,f,s,boost,active.has('Space')||keys.has('Space')||p.drive&&driftBrake(active,p.speed,s),false)
      }
      if(!document.hidden&&(f||(!p.drive&&s)))telemetry?.move('street',p.drive?'drive':'walk',Math.hypot(p.x-x,p.z-z))
    }
    if(area&&!area.available()){
      if(!walking)speed.value=String(Math.round(Math.abs(p.speed)*3.6))
      frame=requestAnimationFrame(render)
      return
    }
    if(textures&&(Math.abs(cx-p.x)>80||Math.abs(cz-p.z)>80)){
      scene.remove(district);release(district,Object.values(textures))
      district=new T.Group()
      trees=openingStreet(district,world,cx=p.x,cz=p.z,textures)
      scene.add(district)
    }
    if(walking&&lens!==62&&Math.abs(p.speed)+Math.abs(p.side)+Math.abs(p.vertical)>.1){
      lens=camera.fov=62
      camera.updateProjectionMatrix()
    }
    const scale=walking?pixelRatio(device,devicePixelRatio,1,innerWidth,innerHeight):Math.min(devicePixelRatio,1.65,Math.sqrt(device.pixels/(innerWidth*innerHeight)))
    const resized=canvas.width!==Math.floor(innerWidth*scale)||canvas.height!==Math.floor(innerHeight*scale)
    if(resized){
      renderer.setSize(Math.floor(innerWidth*scale),Math.floor(innerHeight*scale),false)
      camera.aspect=innerWidth/innerHeight
      camera.fov=walking?lens:62+Math.max(0,1-camera.aspect)*32
      camera.updateProjectionMatrix()
    }
    const dx=Math.sin(p.yaw),dz=-Math.cos(p.yaw)
    const ride=p.roadContact.suspension
    vehicle.position.set(p.x,p.y+.17+ride.height-p.compression,p.z)
    const slope=Math.atan((world.height(p.x+dx,p.z+dz)-world.height(p.x-dx,p.z-dz))/2)
    vehicle.rotation.set(slope,-p.yaw,0,'YXZ')
    chassis.rotation.set(.007+p.dive+ride.pitch,-.023,-.032+p.lean+ride.roll)
    if(area){
      area.frame(dt,revealed,(now-lastCamera)/1000)
      lastCamera=now
    }
    else if(textures){
      const direction=p.rear?-1:1
      const chase=dynamicChase&&!p.rear&&p.drive
      speedView.frame(camera,p,dt,chase)
      const distance=(6+speedView.pull)*direction
      camera.position.set(p.x-distance*dx,p.y+(chase?2.6:3)-speedView.drop,p.z-distance*dz)
      camera.lookAt(p.x+5*dx*direction-dz*speedView.aim,p.y+.8,p.z+5*dz*direction+dx*speedView.aim)
      shot.frame(camera,p,revealed?dt:0)
      // Keep leaf cards edge-on to the camera out of the overhead view.
      const overhead=camera.position.y-p.y>16
      for(const mesh of trees?.upright??[])mesh.visible=!overhead
      for(const mesh of trees?.canopy??[])mesh.visible=overhead
      // Sample a matching angular span of the panorama on narrow phones.
      const span=Math.atan(camera.aspect*Math.tan(camera.fov*Math.PI/360))/Math.PI
      textures.sky.repeat.set(span,.40)
      const aim=Math.atan2(speedView.aim,5+distance)
      textures.sky.offset.set(.58+(p.yaw+aim)/(2*Math.PI)-span/2,.268)
    }
    const [left,top,right,bottom]=world.city.bounds
    const edge=Math.min(p.x-left,right-p.x,p.z-top,bottom-p.z)
    if(!walking)speed.value=edge<15?tr('Межа району'):String(Math.round(Math.abs(p.speed)*3.6))
    knob.style.transform='translate('+thumb.offset[0]+'px,'+thumb.offset[1]+'px)'
    camera.updateMatrix();vehicle.updateMatrix();chassis.updateMatrix()
    // A busy GPU can take several input frames to present one street
    // frame. Wait for spare capacity before submitting traffic-only draws.
    // Steering, acceleration and the descent always bypass this gate.
    spareFrames=revealed&&!area?.software&&dt<.035?spareFrames+1:0
    if(next||resized||spareFrames>=3&&now-lastDraw>=66||changed(previousEye,camera.matrix)||changed(previousCar,vehicle.matrix)||changed(previousBody,chassis.matrix)){
      actorsView.frame(revealed?Math.min(.1,(now-lastDraw)/1000):0)
      lastDraw=now;spareFrames=0
      if(shared&&area&&!revealed)area.drawArrival(shared.draw)
      else if(shared)shared.draw()
      else renderer.render(scene,camera)
      if(revealed)area?.submitted()
      // Count the first submitted movement frame, even when city loading
      // continues long after the touch controls appear.
      if(measuringWalk&&revealed&&Math.hypot(p.x-startX,p.z-startZ)>.02){
        measuringWalk=false
        performance.mark('zp:walk')
      }
      previousEye.copy(camera.matrix);previousCar.copy(vehicle.matrix);previousBody.copy(chassis.matrix)
    }
    if(revealed)frame=requestAnimationFrame(render)
  }
  const stop=()=>{
    cancelAnimationFrame(frame);input.abort();early.stop();packs.stop()
    hud.onpointerdown=hud.onpointermove=hud.onpointerup=hud.onpointercancel=hud.onlostpointercapture=null
    hud.style.pointerEvents='none'
  }
  const finish=()=>{
    stop()
    hud.remove();meter.remove()
    if(area){
      area.dispose()
      release(vehicle,[area.sky]);release(actors)
      return
    }
    if(scene.background instanceof T.Texture)scene.background.dispose()
    release(scene)
    if(!shared)renderer.dispose()
  }
  // Render the real overhead view under the flight. The loader cannot be
  // dismissed until the GPU has finished that frame.
  try{
    render(last)
    // The street assets are ready. Use the remaining GPU wait and aerial
    // view to decode and index the full city, even on a cache hit.
    let warming:Promise<unknown>|undefined
    if(!local){
      const scene=prepareCity()
      if(startup.map)startup.prepared=prepareWorld(startup.map,true)
      // The full renderer reports failures. Keep the street available.
      warming=Promise.all([scene,startup.prepared]).catch(()=>{})
    }
    if(area)await area.ready()
    else if(window.zpArrival)await completeWarmup(renderer.getContext() as WebGL2RenderingContext)
    // With no flight to cover the wait, reveal the playable street while the city warms.
    if(warming&&window.zpArrival){
      progress(90)
      // A slow connection must still get a playable street.
      let timer:number|undefined
      await Promise.race([warming,new Promise(resolve=>{timer=window.setTimeout(resolve,800)})])
      clearTimeout(timer)
    }
    progress(100)
    await land()
  }catch(error){shot.stop();finish();shared?.renderer.dispose();throw error}
  revealed=true
  document.body.classList.toggle('touchUi',touch)
  hud.append(meter)
  document.body.append(hud)
  menuReady(true)
  startup.stage='city'
  if(!touch&&player.drive)early.track(timing)
  startup.drive={cars:()=>actorsView.traffic.cars,shot,player,thumb,held,keys,timing,stop,finish,shared}
  progress(1)
  last=lastCamera=performance.now()
  frame=requestAnimationFrame(render)
}

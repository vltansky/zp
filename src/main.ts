import {telemetry} from './telemetry.ts'
import {followService} from './passenger.ts'
import {multiplayer} from './multiplayer.ts'
import {changeRequestPanel} from './changeRequestPanel.ts'
import parkViews from '../qa/parkViews.json'
import monumentViews from '../qa/monumentViews.json'
import prospectViews from '../qa/prospectViews.json'
import {dniproHes} from './dniproHes.ts'
import {riverSpans} from './riverSpans.ts'
import {fitDriver} from './driverSeat.ts'
import {tyreSurface} from './vehiclePose.ts'
import {tyreTracks} from './tyreTracks.ts'
import {reflectCars} from './carFinish.ts'
import {menu,menuReady} from './menu.ts'
import {GroundQueue} from './groundQueue.ts'
import {FrameBudget} from './frameBudget.ts'
import {lawns} from './lawns.ts'
import {prepareAerial} from './aerial.ts'
import {updatePorches} from './porchShader.ts'
import {roomTexture} from './roomLight.ts'
import {FootTraffic} from './footTraffic.ts'
import {signalTime} from './signalHeads.ts'
import {period} from './signalPlan.ts'
import {Traffic} from './traffic.ts'
import {movingCars} from './movingCars.ts'
import beachViews from '../qa/beachViews.json'
import reveals from '../qa/revealViews.json'
import shoreViews from '../qa/shoreViews.json'
import platformViews from '../qa/platformViews.json'
import municipalViews from '../qa/municipalViews.json'
import playViews from '../qa/playViews.json'
import frontGardenViews from '../qa/frontGardenViews.json'
import entryViews from '../qa/entryViews.json'
import wingViews from '../qa/wingViews.json'
import surveyViews from '../qa/archSurveyViews.json'
import archViews from '../qa/archViews.json'
import avenueViews from '../qa/sobornyiViews.json'
import layerViews from '../qa/layerViews.json'
import {damArrival} from './damba.ts'
import quarterViews from '../qa/quarterViews.json'
import {glassMaterial} from './masonry.ts'
import {windowProbes} from './reflections.ts'
import {localColor,localNormal} from './surfaceLayers.ts'
import {optics} from './optics.ts'
import {followCamera} from './followCamera.ts'
import {walker} from './walker.ts'
import {garage} from './garage.ts'
import {Controls,arrivalView} from "./control.ts"
import {riverHorizon} from './riverHorizon.ts'
import {landmarks,landmarkObstacle} from "./landmarks.ts"
import {updateUnityFlag} from "./unityHill.ts"
import {pole as unityFlagpole} from "./unityPlan.ts"
import * as T from 'three'
import {World,clamp} from './geography.ts'
import {targetAt} from './contactTargets.ts'
import {Player} from './motion.ts'
import {District} from './stream.ts'
import {Atmosphere,skyReady} from './light.ts'
import {polyakWalk} from './polyakWalk.ts'
import {device,pixelRatio} from './deviceProfile.ts'
import {lostContext} from './contextLoss.ts'
import {warmTextures} from './uploadOnce.ts'
import {cacheArrayUniforms} from './uniformCache.ts'
import type {City,Place} from './types.ts'
async function start(){
  const bytes=Uint8Array.from(atob(document.getElementById('data')!.textContent!),ch=>ch.charCodeAt(0))
  const input=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const groundQueue=new GroundQueue(bytes)
  const {green2016,...survey}:City&{green2016:string}=await new Response(input).json()
  const world=new World(survey),city=world.city
  // The foreground and distant bank share the aerial texture. Finish decoding
  // before the first draw to avoid sampling uninitialised material layers.
  // The sky joins them so lit materials compile once, with the environment.
  const [garageFleet,pedestrian,rooms,shore]=await Promise.all([garage(),walker(world.height),roomTexture,riverHorizon(world),localColor.ready,localNormal.ready,prepareAerial(green2016),skyReady])
  const canvas=document.querySelector<HTMLCanvasElement>('#game')!
  const params=new URLSearchParams(location.search)
  const renderer=new T.WebGLRenderer({canvas,antialias:device.antialias,powerPreference:'high-performance'})
  // Skip synchronous gl.getProgramInfoLog() stalls on first use unless debugging shaders.
  renderer.debug.checkShaderErrors=params.has('shaderCheck')
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.14
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.065,1580)
  const sky=new Atmosphere(scene,Math.min(renderer.capabilities.maxTextureSize,device.shadowMapSize),renderer),district=new District(world,scene,groundQueue,renderer.extensions.has('WEBGL_multi_draw')),player=new Player(world)
  const budget=new FrameBudget()
  // A hidden tab may receive no animation callbacks until it resumes.
  document.addEventListener('visibilitychange',()=>budget.pause())
  // Three downsamples larger images on upload, e.g. the 4096 sky on a phone.
  renderer.capabilities.maxTextureSize=Math.min(renderer.capabilities.maxTextureSize,device.textureSize)
  const taps=Math.min(renderer.capabilities.getMaxAnisotropy(),device.anisotropy)
  renderer.capabilities.getMaxAnisotropy=()=>taps
  cacheArrayUniforms(renderer.getContext() as WebGL2RenderingContext)
  lostContext(canvas)
  let preset=sky.quality
  function resize(){
    if(preset!==sky.quality){
      preset=sky.quality
      budget.reset()
      sky.reduce(false)
    }
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
    renderer.setPixelRatio(pixelRatio(device,devicePixelRatio,sky.quality,innerWidth,innerHeight,budget.scale))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize();window.addEventListener('resize',resize)
  const referenceCapture=params.has('qa')&&params.has('reference')
  const scenery=(x:number,z:number,r:number)=>district.obstacle(x,z,r)||landmarkObstacle(x,z,r,world.ground(x,z))
  // Both simulations are constructed before either seeds traffic. Their
  // shared clearance includes the extra 5 cm of a moving car's collision hull.
  const traffic:Traffic=new Traffic(world,(x,z,r)=>scenery(x,z,r)||foot.obstacle(x,z,r+.05))
  const foot=new FootTraffic(world,(x,z,r)=>scenery(x,z,r)||traffic.obstacle(x,z,r),()=>traffic.cars)
  const road=tyreSurface(district)
  const fleet=movingCars(world,traffic,garageFleet.classic,pedestrian.riders,garageFleet.models,garageFleet.buses,road)
  fitDriver(garageFleet.choices,pedestrian.riders.driver)
  const grass=lawns(district)
  scene.add(fleet.group,pedestrian.passers.group,grass.mesh)
  let session:ReturnType<typeof multiplayer>
  let seeded=false
  let reference=false
  type View={yaw:number;pitch:number;fov:number}
  function arrive(p:Place,view?:View):[Place,View?]{
    if(p.id!=='damba'||view&&view!==damArrival)return [p,view]
    const {x,z,yaw}=damArrival
    return [{...p,p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},damArrival]
  }
  const heading=(p:Place)=>Math.atan2(p.target[0]-p.p[0],p.p[1]-p.target[1])
  function jump(place:Place,pose?:View){
    const [p,arrival]=arrive(place,pose)
    let view=arrival
    // Populate the destination before resolving its street furniture collisions.
    // Clear the old region before finding a free arrival. Seed again
    // only after the player has settled, including the initial car toggle.
    traffic.cars=[];foot.people=[];seeded=false
    district.update(...p.p,heading(p),sky.quality)
    district.load(Infinity,true);player.place(p)
    view??=arrivalView(p)
    if(view){player.yaw=view.yaw;player.pitch=view.pitch}
    session?.jump()
    pedestrian.resetHeading(player.yaw)
    reference=!!view
    cam.fov=view?.fov??62;cam.updateProjectionMatrix()
  }
  // Load the arrival cell only after the static and streamed collision queries are live.
  // Gallery links refer to reviewed, walkable poses. Only use a known id
  // and keep a human eye height even for the low TV camera comparison.
  const key=location.hash.slice(1)
  const layer=layerViews.find(v=>v.id===key&&city.details?.some(d=>d.id===v.ref))
    ??surveyViews.find(v=>'arch-'+v.id===key)
    ??archViews.find(v=>'arch-'+v.id===key)
    ??parkViews.find(v=>'park-'+v.id===key)
    ??monumentViews.find(v=>'monument-'+v.id===key)
    ??prospectViews.find(v=>'city-'+v.id===key)
    ??avenueViews.find(v=>'sobornyi-'+v.id===key)
    ??beachViews.find(v=>'beach-'+v.id===key)
    ??reveals.find(v=>'facade-'+v.id===key)
    ??shoreViews.find(v=>'river-'+v.id===key)
    ??platformViews.find(v=>'stop-'+v.id===key)
    ??municipalViews.find(v=>'court-'+v.id===key)
    ??playViews.find(v=>'play-'+v.id===key)
    ??frontGardenViews.find(v=>'garden-'+v.id===key)
    ??entryViews.find(v=>'porch-'+v.id===key)
    ??wingViews.find(v=>'yard-'+v.id===key)
  const view=quarterViews.find(v=>v.id===key)??layer
  const walk=key==='walk'?polyakWalk:key==='walk-back'?polyakWalk.slice().reverse():undefined
  const nearby=key==='walk-back'||view&&(view.z< -350||view.id.startsWith('route-'))?'april':'home'
  // The map and R still use the first place as home. Only an unlinked
  // game starts on Sobornyi. Reference sweeps retain their original origin.
  const opening=!key&&!referenceCapture
  const range=(p:Place)=>layer?Math.hypot(p.p[0]-layer.x,p.p[1]-layer.z):Infinity
  const arrival=layer?city.places.reduce((a,b)=>range(a)<range(b)?a:b):
    city.places.find(p=>p.id===key)??city.places.find(p=>p.id===(opening?'april':nearby))??city.places[0]
  const boot:Place=walk?{...arrival,p:walk[0],target:walk[1]}:
    view?{...arrival,p:[view.x,view.z],target:[view.x+Math.sin(view.yaw),view.z-Math.cos(view.yaw)]}:arrival
  // Start the arrival on the worker while the main thread builds the
  // landmarks. Behind the camera only the collision cells load before the
  // first frame. The rest streams in with the regular queue.
  const [first]=arrive(boot,view)
  const prepared=district.prepare(...first.p,heading(first),sky.quality)
  scene.add(landmarks(world),shore.mesh)
  const showSpans=riverSpans(world,scene)
  const showDam=dniproHes(world,scene)
  player.people=(x,z,r,y)=>foot.obstacle(x,z,r,y)
  player.vehicleTarget=(x,z,r)=>targetAt(world,district,traffic.cars,x,z,r)
  player.pedestrianContact=(x,z,r,y)=>foot.vehicleContact(player,x,z,r,y)
  // Placement and walking still require an empty hull. Only actual driving
  // steps can trigger a pedestrian reaction after static clearance succeeds.
  player.obstacle=(x,z,r,moving)=>district.obstacle(x,z,r)||landmarkObstacle(x,z,r,player.y)||traffic.obstacle(x,z,r)||(!moving&&foot.obstacle(x,z,r))
  await prepared
  if(view){
    sky.hour=view.hour??14
    if('weather' in view&&view.weather==='Overcast')sky.weather='Overcast'
    sky.set()
  }
  jump(boot,view)
  if(!walk&&!view&&opening)player.toggle('opening')
  const frameCamera=followCamera(cam)
  const tracks=tyreTracks(road)
  scene.add(garageFleet.car,pedestrian.body,tracks.mesh)
  const glazing=windowProbes(renderer,scene,world,glassMaterial,rooms,[pedestrian.body,garageFleet.car,sky.drops,fleet.group,pedestrian.passers.group],fleet.glass)
  reflectCars(glazing.road)
  const optic=optics(renderer,cam,scene,glazing.road)
  const fogFallback=new T.Color(0xd1dce7)
  const opticsEnv={sunDir:sky.dir,sunColor:sky.sun.color,fogColor:fogFallback,sunStrength:1,overcast:0}
  const draw=(movingFast=false)=>{
    const cloud=sky.weather!=='Clear'
    opticsEnv.fogColor=scene.fog instanceof T.FogExp2?scene.fog.color:fogFallback
    opticsEnv.sunStrength=sky.light*(cloud?.18:1)
    opticsEnv.overcast=cloud?1:0
    optic(sky.quality,sky.reduced?0:1-sky.light,!sky.reduced&&sky.weather==='Rain',movingFast,opticsEnv)
  }
  // Pre-warm hidden vehicle and pedestrian instance pools behind the start menu
  // or on idle frames so encountering a new car or clothing variant mid-drive
  // never compiles a fresh shader on the critical path. Deduplicate by material
  // and re-scan so asynchronously added LOD pools are also covered.
  let warmed=new WeakSet<T.Material>()
  let warmedQuality=-1
  function warmStep(limit:number){
    if(warmedQuality!==sky.quality){warmedQuality=sky.quality;warmed=new WeakSet()}
    const stop=performance.now()+limit
    warmTextures(renderer,Math.max(0,stop-performance.now()))
    if(performance.now()>=stop)return
    for(const root of [fleet.group,pedestrian.passers.group]){
      const queue:[T.Mesh,T.Material][]=[]
      root.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        const mat=Array.isArray(o.material)?o.material[0]:o.material
        if(!mat||warmed.has(mat))return
        if(o.visible){warmed.add(mat);return}
        queue.push([o,mat])
      })
      for(const [o,mat] of queue){
        if(warmed.has(mat))continue
        warmed.add(mat)
        o.visible=true
        try{optic.warm(sky.quality,o)}finally{o.visible=false}
        if(performance.now()>=stop)return
      }
    }
  }
  const ui=new Controls(player,sky,jump,resize,arrival,garageFleet.choices.map(c=>c.name),cam,traffic)
  session=multiplayer(ui,scene,cam,garageFleet.choices,pedestrian.body,pedestrian.animations,scenery)
  // A change request draws one extra frame on Tab and copies it before the buffer is discarded.
  changeRequestPanel(ui,garageFleet.choices.map(c=>c.name),()=>{draw();return canvas})
  // Everything else in the scene is static between streaming updates.
  sky.cacheShadows(renderer,[fleet.group,pedestrian.passers.group,pedestrian.body,garageFleet.car,...(session?[session.group]:[])])
  if(walk)ui.atlas.guideWalk(walk)
  let last=performance.now(),frames=0
  const stats={frames:0,dt:0,draws:0,triangles:0}
  function render(now:number){
    const elapsed=(now-last)/1000;last=now
    const p=player,dt=clamp(elapsed,0,.10),x=p.x,z=p.z
    ui.frame(dt,now,traffic.cars)
    // Driving can keep the queue busy for the whole trip. Count those
    // frames, but discard menu time before the early return below.
    const active=!params.has('qa')&&!reference&&!menu.open&&!ui.paused&&!document.hidden
    if(budget.sample(elapsed,active)){
      sky.reduce(budget.reduced)
      resize()
    }
    // Keep the first frames for loading, then skip GPU work behind the opaque
    // menu. Nothing is drawn meanwhile, so spend those frames on the rest of
    // the neighbourhood: play then starts on a complete view.
    if(menu.open&&frames>=2){telemetry?.flush();district.load(12);if(!district.queue.length)warmStep(12);requestAnimationFrame(render);return}
    // Curated photo angles stay fixed until gameplay resumes.
    if(reference&&(p.drive||Math.abs(p.speed)+Math.abs(p.side)>.1||Math.abs(p.vertical)>.15)){
      reference=false
      cam.fov=62;cam.updateProjectionMatrix()
    }
    // Stream for the camera's heading, which differs from the body when
    // looking around, riding transit or looking behind the car. Photo mode
    // streams around its own free camera.
    const photo=ui.photo
    const speed=p.drive?Math.abs(p.speed):0
    const drivingFast=!referenceCapture&&!photo.active&&p.drive&&speed>12
    if(photo.active)district.update(cam.position.x,cam.position.z,photo.yaw,sky.quality)
    else district.update(p.x,p.z,p.yaw+(p.drive&&p.rear?Math.PI:p.view),sky.quality,p.trip?p.yaw:undefined,speed)
    district.load(1.2)
    if(ui.traffic){
      if(!seeded){traffic.reset(p);foot.reset(p);seeded=true}
      else if(!ui.paused&&!referenceCapture){
        const n=Math.ceil(dt/.04)
        for(let i=0;i<n;i++)traffic.frame(p,dt/n,sky.weather==='Rain')
        foot.frame(p,dt)
      }
    }else if(seeded){traffic.cars=[];foot.people=[];seeded=false}
    if(p.trip&&!ui.paused){
      followService(p)
      ui.checkExit()
    }
    telemetry?.frame(elapsed,!menu.open&&!ui.paused&&!document.hidden&&!referenceCapture,
      Math.hypot(p.x-x,p.z-z),p.trip?'ride':p.drive?'drive':'walk')
    // Keep the same phase clock when traffic is disabled. Paused and
    // reference frames remain frozen, including newly streamed signals.
    if(world.signals){
      if(!ui.traffic&&!ui.paused&&!referenceCapture)world.signals.time=(world.signals.time+dt)%period
      signalTime.value=world.signals.time
    }
    const tilt=p.drive?clamp((world.ground(p.x+Math.sin(p.yaw)*2,p.z-Math.cos(p.yaw)*2,p.y,true)-p.y)/2,-.21,.21):0
    const obscured=photo.active?!!p.trip:frameCamera(p,referenceCapture||reference,ui.paused?0:dt)
    showSpans(p.x,p.z,sky.quality)
    showDam(cam.position.x,cam.position.z,sky.quality)
    grass.frame(cam.position,drivingFast)
    pedestrian.frame(p,!obscured,photo.active?0:dt,p.x-x,p.z-z)
    tracks.update(p,ui.paused?0:dt)
    garageFleet.frame(p,!obscured,ui.paused?0:dt,road)
    // The cloth spans only a few pixels past 2 km. Skip buffer uploads there.
    if(Math.hypot(cam.position.x-unityFlagpole[0],cam.position.z-unityFlagpole[1])<2000)
      updateUnityFlag(now*.001)
    sky.frame(cam.position,now*.001,p,tilt,district.lamps,district.nearShadowRevision,
      pedestrian.body.visible||garageFleet.car.visible||!!session?.group.children.length||(traffic.cars.length>0||foot.people.length>0)&&!referenceCapture&&!ui.paused,!district.queue.length,district.farShadowRevision,drivingFast)
    fleet.update(cam)
    pedestrian.passers.update(foot,cam)
    updatePorches(district.porches,cam.position,sky.light)
    // Keep transient players out of the cached window reflections.
    if(session)session.group.visible=false
    glazing.refresh(cam.position,sky,district.queue.length===0&&!budget.reduced,drivingFast)
    if(session)session.group.visible=true
    // Upload any late-decoding shared HTMLImageElement textures one at a time
    // instead of letting first visibility trigger a 20-34 ms texSubImage2D stall.
    if(!referenceCapture)warmTextures(renderer,.5)
    // Warm remaining hidden fleet/pedestrian materials even while glazing runs
    // (skip only during reference captures or active streaming) so vehicles and
    // pedestrians encountered later never compile a shader mid-drive.
    if(!referenceCapture&&!district.queue.length)warmStep(drivingFast?1:4)
    session?.frame(dt,now,!obscured)
    shore.frame(cam,sky,now*.001)
    draw(drivingFast)
    photo.finish(canvas)
    stats.frames=++frames;stats.dt=elapsed;stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles
    if(frames===2){menuReady();telemetry?.ready()}
    requestAnimationFrame(render)
  }
  // Upload already-decoded shared textures before first drive frame so lazy
  // HTMLImageElement decodes never stall texSubImage2D mid-route.
  warmTextures(renderer,Infinity)
  if(location.search.includes('qa'))Object.assign(window,{sim:{tracks,traffic,fleet,foot,passers:pedestrian.passers,glazing,city,district,world,player,ui,jump,cam,renderer,stats,sky,resize,car:garageFleet.car,walker:pedestrian}})
  requestAnimationFrame(render)
}
start().catch(err=>{telemetry?.fault('startup',err);const loading=document.getElementById('loading')!;document.body.append(loading);menu.close();loading.textContent='Не вдалося запустити гру. '+err.message;console.error(err)})

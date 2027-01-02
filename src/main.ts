import {keyDrive} from './joystick.ts'
import {cityPass,partLimit} from './sceneCull.ts'
import {resetSparks,warmLight} from './newYear/sparkler.ts'
import {tr} from './i18n.ts'
import {carIndex,carNames,selectCar} from './carChoice.ts'
import {nearbyCar} from './takeCar.ts'
import {takenBus} from './takenBus.ts'
import {Riders,collectStands,type Stand as RiderStand} from './riders.ts'
import {followTram,nearbyTram} from './tramDrive.ts'
import {drivingWatch} from './drivingWatch.ts'
import {poplarFluff} from './poplarFluff.ts'
import {retailReady} from './retailMarks.ts'
import {prepareWorld} from './startupWorld.ts'
import {preparePalette,glassMaterial} from './masonry.ts'
import VehicleWorker from './vehicleWorker.ts?worker&inline'
import {buildFleet,fleetReady} from './vehicleLod.ts'
import {peerWarmup} from './peerWarmup.ts'
import {buildInTurn,lifeTurn} from './lifeShaders.ts'
import {inSlices,finish,resumeLater,runFor} from './startupWork.ts'
import {uniforms} from './warmScene.ts'
import {gaugeStreet,pictureDrawn} from './openingFrames.ts'
import {startup,chosen,progress,failed,land} from './startup.ts'
import {loadingFrame,loadingTimer} from './hiddenLoad.ts'
import {clubMemory} from './clubMemory.ts'
import {doorPlay} from './doorPlay.ts'
import {drawnDoors} from './doorsteps.ts'
import {basinReflections} from './poolMirror.ts'
import {advanceWind,leafArraysReady,startLeafNormals} from './foliage.ts'
import {appMenu} from './desktopDownload.ts'
import {telemetry} from './telemetry.ts'
import {trackPlayRewards} from './playerBadges.ts'
import {tourOf} from './routeChoice.ts'
import {keepVisit} from './lastVisit.ts'
import {coatOf,colours} from './carCoat.ts'
import {followService} from './passenger.ts'
import {multiplayer} from './multiplayer.ts'
import {FireworkPlay} from './newYear/fireworkPlay.ts'
import {arenaCentre} from './arenaPlan.ts'
import {crowdReach,matchdayForced} from './matchday/schedule.ts'
import {cityEvents} from './cityEvents.ts'
import {galaPreview} from './newYear/showPlan.ts'
import {playerChanges} from './playerChanges.ts'
import {gameHost} from './games/host.ts'
import {dniproHes} from './dniproHes.ts'
import {riverSpans} from './riverSpans.ts'
import {fitDriver} from './driverSeat.ts'
import {tyreSurface} from './vehiclePose.ts'
import {tyreTracks} from './tyreTracks.ts'
import {driveEffects} from './driveEffects.ts'
import {reflectCars} from './carFinish.ts'
import {initialSpawn} from './homeSave.ts'
import {lastPlace,spawnDestination} from './spawnDestination.ts'
import type {Lobby,Start} from './lobby.ts'
import {sameStart} from './sameStart.ts'
import {clear} from './arrivalSpot.ts'
import {arrivalCamera} from './arrivalCamera.ts'
import {showroomCamera} from './showroomCamera.ts'
import {lessonDue} from './lesson.ts'
import {directStart,firstVisit,openingId,menu,menuReady} from './menu.ts'
import {FrameBudget,presentationRatio,ProMotionPacer,RetinaBudget} from './frameBudget.ts'
import {applyGpuTier} from './gpuTier.ts'
import {applyAdaptiveLoad,createQualityFallback} from './adaptiveLoad.ts'
import {connectPerf} from './perfMonitor.ts'
import {lawns} from './lawns.ts'
import {litter} from './litter.ts'
import {prepareAerial,preloadAerial} from './aerial.ts'
import {updatePorches} from './porchShader.ts'
import {roomTexture} from './roomLight.ts'
import {FootTraffic} from './footTraffic.ts'
import {signalTime} from './signalHeads.ts'
import {period} from './signalPlan.ts'
import {Traffic} from './traffic.ts'
import {farBudget,farTraffic,type FarTraffic} from './farTraffic.ts'
import {LooseCars} from './looseCars.ts'
import {npcSync} from './npcSync.ts'
import {turnShaders} from './turnShaders.ts'
import {updateLampGrid} from './lampGrid.ts'
import {beamLevel} from './lampGlow.ts'
import {updateLampStreaks} from './lampStreaks.ts'
import {FineCrowns} from './crownDetail.ts'
import {leftOut,programReady} from './programReady.ts'
import {shaderWait} from './shaderWait.ts'
import {pictureClues} from './pictureClues.ts'
import {splitFacades} from './facadeRanges.ts'
import {skipEmptyPools} from './emptyPools.ts'
import {fleetSteps,type movingCars} from './movingCars.ts'
import {Trams} from './trams.ts'
import {ChildTrain} from './childRail/train.ts'
import {moveScenery,stage} from './movers.ts'
import {damArrival} from './damba.ts'
import {shopDisplays} from './shopAtlas.ts'
import {windowProbes} from './reflections.ts'
import {localColor,localNormal} from './surfaceLayers.ts'
import {optics} from './optics.ts'
import {local} from './localExposure.ts'
import {parseView} from './photoView.ts'
import {cityDay} from './cityDay/mode.ts'
import {fairHint} from './cityDay/hint.ts'
import {season,seasonSpot,winter} from './season.ts'
import {askSpawn,facing,playsSolo} from './spawnStreets.ts'
import {watchReleases} from './newRelease.ts'
import {wireRows} from './thinWires.ts'
import type {TemporalFrame} from './temporalOptics.ts'
import {followCamera} from './followCamera.ts'
import {swimView} from './swimView.ts'
import {gesturePose} from './gesturePose.ts'
import {swimScene} from './swimScene.ts'
import {stoneArm} from './stoneArm.ts'
import {Pastimes} from './pastimes/index.ts'
import {goalBeacon} from './goalBeacon.ts'
import {stationTrains} from './stationTrains.ts'
import {away,offMap,town} from './towns.ts'
import {followPlaceLink,placeLink} from './placeLink.ts'
import {cabinView,inCabin} from './cabinView.ts'
import {rushAt} from './speedView.ts'
import {walker,preloadWalker} from './walker.ts'
import {cafeDrink} from './cafeDrink.ts'
import {smokeBreak} from './smokeBreak.ts'
import {garage,starterGarage} from './garage.ts'
import {Controls,arrivalView} from "./control.ts"
import {riverHorizon,preloadHorizon} from './riverHorizon.ts'
import {HiddenDraws} from './hiddenDraws.ts'
import {landmarks} from './landmarks.ts'
import {buildLandmarkObstacles} from './landmark-collision.ts'
import {updateUnityFlag} from "./unityHill.ts"
import {pole as unityFlagpole} from "./unityPlan.ts"
import * as T from 'three'
import {Birds} from './birds.ts'
import {snowTrail} from './snowTrail.ts'
import {winterStreet} from './winterStreet.ts'
import {clamp} from './planar.ts'
import {targetAt,type Movers} from './contactTargets.ts'
import {Player} from './motion.ts'
import {beginGlass} from './trafficGlass.ts'
import {streetSpill} from './streetSpill.ts'
import {BounceLight} from './bounceLight.ts'
import {District} from './stream.ts'
import {mapLanding} from './mapLanding.ts'
import {LobbyRide} from './lobbyRide.ts'
import {Atmosphere,skyReady} from './light.ts'
import {mapReach,mapShadow} from './sunCascade.ts'
import {filmCurve} from './filmCurve.ts'
import {raining,slippery,wetRoads} from './wetness.ts'
import {clock} from './bustle.ts'
import {polyakWalk} from './polyakWalk.ts'
import {device,pixelRatio,recovering} from './deviceProfile.ts'
import {cacheArrayUniforms} from './uniformCache.ts'
import {craftScene} from './craftScene.ts'
import {standing,type Stand} from './craft.ts'
import {graphicsPrefs,resolvePixelRatio} from './graphicsSettings.ts'
import {graphicsFailed,lostContext} from './contextLoss.ts'
import {cityRenderer,NoGraphics} from './cityRenderer.ts'
import type {Place} from './types.ts'
function decodeMap(base64:string){
  const encoded=atob(base64),bytes=new Uint8Array(encoded.length)
  for(let i=0;i<encoded.length;i++)bytes[i]=encoded.charCodeAt(i)
  return bytes
}
async function start(){
  const params=new URLSearchParams(location.search)
  const data=document.getElementById('data')!
  const drive=startup.drive
  // The street or the title must keep answering while the city is built.
  const flying=!!window.zpArrival
  // Resolve the private start alongside city loading. Explicit trips and links
  // must keep their own destinations, including returning from another city.
  const startTask=directStart&&!away&&!seasonSpot&&!drive&&!params.has('trial')&&!params.has('meet')&&!params.has('friend')&&
    params.get('account')!=='connected'?initialSpawn():undefined
  // A place picked in the lobby wins over the kept start.
  const lobby=startup.lobby
  const spawnTask=directStart&&!away&&openingId==='april'&&!seasonSpot&&!drive&&!playsSolo()
    ?askSpawn(new URL(location.href),document.querySelector<HTMLMetaElement>('meta[name="zp-relay"]')?.content??''):undefined
  const gentle=flying||!!drive||menu.open
  // Start with the Tavria. Once the map arrives, overlap the remaining
  // downloads with city construction, including on a phone.
  const mobileFast=device.mobile&&!params.has('qa')
  const deferTraffic=!params.has('qa')&&!menu.open&&!location.hash&&!drive
  const mapped=startup.map
  const indexed=startup.prepared??prepareWorld(startup.map??Promise.resolve(decodeMap(data.textContent!)),gentle,mobileFast)
  startup.prepared=undefined
  startup.map=undefined
  data.remove()
  // Start downloading vehicles and horizon/satellite imagery while the city
  // map downloads and indexes instead of waiting for World construction.
  // Deferred opening: 1 starter car + 7 texture tasks = 8 steps; full: 18 steps (30%..70%).
  const assetSteps=deferTraffic?8:18
  let ready=0,assetsVisible=false
  const tick=()=>{
    ready++
    if(assetsVisible)progress(30+Math.round(40*ready/assetSteps))
  }
  const track=async<T>(task:Promise<T>)=>{
    const value=await task
    tick()
    return value
  }
  const starterTask=deferTraffic?track(starterGarage(gentle)):undefined
  const fullGarageTask=deferTraffic?undefined:garage(gentle,tick)
  const walkerModel=deferTraffic?undefined:track(preloadWalker())
  let gestureModel:Awaited<ReturnType<typeof walker>>|undefined
  // Prepare the hands independently of the traffic downloads and shader warmup.
  const loadLife=(starter:Awaited<ReturnType<typeof starterGarage>>)=>
    Promise.all([starter.loadRest(true),Promise.all([indexed,preloadWalker()]).then(async([{world},sam])=>{
      if(mobileFast)await resumeLater()
      const ped=await walker(world.height,true,Promise.resolve(sam))
      gestureModel=ped
      return ped
    })])
  // The map comes first on a slow connection: nothing can be built without it.
  const lifeModels=starterTask?Promise.all([starterTask,mapped]).then(([starter])=>loadLife(starter)):undefined
  const horizonImage=preloadHorizon()
  const aerialImage=preloadAerial()
  // Silence early rejections if `indexed` fails before Promise.all awaits these.
  for(const task of [starterTask,fullGarageTask,walkerModel,lifeModels,horizonImage,aerialImage])void task?.catch(()=>{})
  const {green2016,world,groundQueue}=await indexed
  progress(20)
  const city=world.city
  // The foreground and distant bank share the aerial texture. Finish decoding
  // before the first draw to avoid sampling uninitialised material layers.
  // The sky joins them so lit materials compile once, with the environment.
  progress(30)
  assetsVisible=true
  if(ready)progress(30+Math.round(40*ready/assetSteps))
  const [starterFleet,fullGarage,initialPedestrian,rooms,shore]=await Promise.all([
    starterTask,fullGarageTask,
    deferTraffic?undefined:track(walker(world.height,gentle,walkerModel)),
    track(roomTexture),
    track(riverHorizon(world,gentle,horizonImage)),track(localColor.ready),track(localNormal.ready),
    track(leafArraysReady),retailReady,
    track(prepareAerial(green2016,aerialImage)),track(skyReady)
  ])
  const garageFleet=(starterFleet??fullGarage)!
  let pedestrian=initialPedestrian
  const canvas=document.querySelector<HTMLCanvasElement>('#game')!
  if(gentle)await resumeLater()
  const renderer=drive?.shared?.renderer??await cityRenderer(canvas)
  // Install before yielding to the browser. A loss during setup would
  // otherwise miss both the recovery prompt and the next-load hint.
  const lost=drive?.shared?.lost??lostContext(canvas)
  // Skip blocking gl.getProgramInfoLog / gl.getShaderInfoLog sync IPC calls on ANGLE/Metal.
  renderer.debug.checkShaderErrors=false
  // Three counts vertex and fragment bindings together against the fragment
  // limit. Glass uses one vertex bounce map alongside 16 fragment samplers.
  const glContext=renderer.getContext()
  renderer.capabilities.maxTextures=Math.min(renderer.capabilities.maxTextures+1,
    glContext.getParameter(glContext.MAX_COMBINED_TEXTURE_IMAGE_UNITS))
  // A shared renderer was wrapped where the opening street created it.
  if(!drive?.shared){
    cacheArrayUniforms(renderer.getContext() as WebGL2RenderingContext)
    const pv=renderer.getContext().getExtension('WEBGL_provoking_vertex')
    pv?.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL)
  }
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;filmCurve(renderer)
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.065,1580)
  // The scene stays at the origin. An automatic matrix here would make Three
  // multiply the world matrix of every object again on every frame.
  scene.matrixAutoUpdate=false
  skipEmptyPools(renderer,mobileFast?256:64)
  if(device.mobile)splitFacades(renderer)
  const shaders=programReady(renderer,scene,undefined,mobileFast?200:0)
  if(gentle)await resumeLater()
  const sky=new Atmosphere(scene,Math.min(renderer.capabilities.maxTextureSize,device.shadowMapSize)),district=new District(world,scene,groundQueue,renderer.extensions.has('WEBGL_multi_draw')),player=new Player(world)
  drawnDoors.lists=()=>district.doors()
  player.sport=player.natural=true
  district.overview(renderer,mesh=>optic.compileAsync(mesh,sky.quality))
  const bounce=new BounceLight(groundQueue)
  sky.steady=params.has('qa');sky.calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  // Software rasterizers spend seconds per shadowed HDR frame. Start
  // with the existing low preset there; the quality selector stays live.
  const failedGraphics=graphicsFailed()
  const budget=new FrameBudget(failedGraphics?1:device.sharpRatio/device.ratios[1],device.mobile)
  const retina=new RetinaBudget()
  const pacer=new ProMotionPacer()
  const glInfo=glContext.getExtension('WEBGL_debug_renderer_info'),rendererName=glInfo?String(glContext.getParameter(glInfo.UNMASKED_RENDERER_WEBGL)??''):''
  const autoTier=!params.has('qa')&&!params.has('graphics')&&graphicsPrefs.preset===null
  const gpuTier=applyGpuTier(rendererName,device.mobile,autoTier,!!drive?.player.drive||flying,{sky,budget,scene,district})
  if(graphicsPrefs.preset!==null&&gpuTier!=='software'){sky.quality=graphicsPrefs.preset;sky.set()}
  const qualityFallback=createQualityFallback(autoTier&&!params.has('benchmark'))
  // A hidden tab may receive no animation callbacks until it resumes.
  document.addEventListener('visibilitychange',()=>{budget.pause();pacer.pause()})
  // Three downsamples larger images on upload, e.g. the 4096 sky on a phone.
  renderer.capabilities.maxTextureSize=Math.min(renderer.capabilities.maxTextureSize,device.textureSize)
  sky.drawSky(renderer)
  const handoff=device.mobile&&!!drive
  let streetOwnsSize=!!drive?.shared
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const retinaEnabled=!params.has('qa')&&!device.mobile&&!failedGraphics
  const ratio=(native=retina.native)=>resolvePixelRatio(graphicsPrefs,device,devicePixelRatio,sky.quality,innerWidth,innerHeight,graphicsPrefs.adaptive?budget.scale:1,native)
  // After the menu, a jump or another preset almost every mesh needs a new
  // program. Waiting once looks better than a city that appears in pieces.
  let preset=sky.quality,whole=false
  let shownRatio=0,adaptive=false
  const internal=new T.Vector2()
  function resize(){
    if(preset!==sky.quality){preset=sky.quality;retina.reset();whole=true;budget.reset();scene.environment=sky.environment;sky.reduce(false)}
    else if(!graphicsPrefs.adaptive){budget.reset();sky.reduce(false)}
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
    adaptive=retinaEnabled&&graphicsPrefs.resolution==='auto'&&sky.quality===2&&devicePixelRatio>device.ratios[2]&&!budget.reduced
    if(!adaptive)retina.reset()
    shownRatio=ratio()
    internal.set(innerWidth,innerHeight).multiplyScalar(shownRatio).floor()
    // Resizing clears the shared screen. Do it in the same callback
    // as the first city draw, after the opening animation has stopped.
    if(streetOwnsSize)return
    // The swap chain can block the entire driving frame for seconds. Only the
    // offscreen targets follow load. Low and fallback draw directly to the screen.
    const native=retinaEnabled&&sky.quality===2&&devicePixelRatio>device.ratios[2]
    const base=pixelRatio(device,devicePixelRatio,sky.quality,innerWidth,innerHeight,1,native)
    const output=presentationRatio(shownRatio,base,sky.quality>0&&hdr)
    if(renderer.getPixelRatio()!==output||canvas.width!==Math.floor(innerWidth*output)||canvas.height!==Math.floor(innerHeight*output))
      renderer.setDrawingBufferSize(innerWidth,innerHeight,output)
  }
  resize();window.addEventListener('resize',resize)
  progress(72)
  const heading=(p:Pick<Place,'p'|'target'>)=>Math.atan2(p.target[0]-p.p[0],p.p[1]-p.target[1])
  // Start the worker on the actual arrival blocks while the main thread
  // prepares traffic, props and materials. prepare() reuses these jobs.
  // Behind the lobby this is the highlighted place. Another pick moves the player later, see settle().
  let picked=lobby&&(lobby.picked??lobby.likely())
  const startAt=picked?.own??(lobby?undefined:await startTask)
  const destinationOf=(start:Start|undefined,own=start?.own)=>start?.last?lastPlace(world,start.last):start?.at?{place:start.at,drive:true}:
    own&&own.choice?.kind!=='default'?spawnDestination(world,own.choice,own.home):undefined
  let personal=destinationOf(picked,startAt)
  const preferred=personal?.place
  const atHome=preferred&&!lobby&&!startAt?.choice
  const street=preferred?undefined:await spawnTask
  const assigned=street&&facing(street)
  const destination=flying&&(preferred??assigned??city.places.find(p=>p.id===openingId))
  if(destination)district.prime(...destination.p,heading(destination),sky.quality)
  const referenceCapture=params.has('qa')&&params.has('reference')
  const landmarkObstacle=buildLandmarkObstacles(world.city)
  const noSwimmers:[]=[]
  const newYear=winter||!params.has('qa')||params.has('fireworks')?(await import('./newYear/index.ts')).newYear(world,winter):undefined
  if(newYear)scene.add(newYear.group)
  const drifts=winter&&newYear?(await import('./snowdrifts.ts')).snowdrifts(world,newYear.solid):undefined
  if(drifts)scene.add(drifts.group)
  const fixed=(x:number,z:number,r:number)=>district.obstacle(x,z,r)||landmarkObstacle(x,z,r,world.ground)||!!newYear?.solid(x,z,r)
  const surface=(x:number,y:number,z:number)=>{
    const top=world.height(x,z)
    return y<top-.1&&world.wet(x,z,y)?top:undefined
  }
  const scenery=(x:number,z:number,r:number)=>fixed(x,z,r)||loose.obstacle(x,z,r)||player.carSolid(x,z,r)
  // Both simulations are constructed before either seeds traffic. Their
  // shared clearance includes the extra 5 cm of a moving car's collision hull.
  if(gentle)await resumeLater()
  // Helicopters left in the street. Empty unless the player landed one there.
  let stands:readonly Stand[]=[]
  const parked=(x:number,z:number,r:number)=>standing(stands,x,z,r)
  const traffic:Traffic=new Traffic(world,(x,z,r)=>scenery(x,z,r)||stands.length>0&&parked(x,z,r)||foot.obstacle(x,z,r+.05)||trams.obstacle(x,z,r))
  if(gentle)await resumeLater()
  const foot=new FootTraffic(world,(x,z,r)=>scenery(x,z,r)||stands.length>0&&parked(x,z,r)||traffic.obstacle(x,z,r)||trams.obstacle(x,z,r),()=>traffic.cars,traffic.buses.served)
  traffic.crossers=foot.crossers
  // Trams stop for cars, people and the player on the track ahead. Cars and
  // people in turn never step into a tram body.
  if(gentle)await resumeLater()
  const trams=new Trams(world,(x,z,r)=>traffic.obstacle(x,z,r)||foot.obstacle(x,z,r)||loose.obstacle(x,z,r)||player.carSolid(x,z,r)||stands.length>0&&parked(x,z,r))
  const crowd=npcSync(world,traffic,foot)
  // Parked cars that were driven into. Only the simulating side pushes
  // anything: a follower's traffic is the host's poses.
  const childTrain=new ChildTrain(world,(x,z,r)=>!player.ghost&&Math.hypot(player.x-x,player.z-z)<r+(player.drive?1.6:.3)||traffic.obstacle(x,z,r)||foot.obstacle(x,z,r))
  const loose:LooseCars=new LooseCars(world,(x,z,r)=>fixed(x,z,r)||foot.obstacle(x,z,r)||traffic.obstacle(x,z,r)||trams.obstacle(x,z,r),
    (x,z,r,except)=>targetAt(world,district,traffic.cars,x,z,r,movers(),except))
  const pushers:Movers={shove:traffic.shove,loose,trams}
  const movers=()=>crowd.following?undefined:pushers
  const ghostMovers:Movers={shove:traffic.shove,loose}
  traffic.strike=(x,z,r)=>targetAt(world,district,[],x,z,r,movers())
  const road=tyreSurface(district)
  const vehicleGlass=new T.MeshStandardMaterial({color:0x303f45,side:T.DoubleSide,transparent:true,depthWrite:false,roughness:.29,metalness:.1})
  const fleetGroup=new T.Group(),passersGroup=new T.Group(),bodyGroup=new T.Group(),armsGroup=new T.Group()
  let fleet:ReturnType<typeof movingCars>|undefined,farCars:FarTraffic|undefined
  const farSlots=farBudget(device,2,recovering).cars
  if(fullGarage&&pedestrian){
    if(gentle)await resumeLater()
    const assembly=fleetSteps(world,traffic,fullGarage.classic,pedestrian.riders,fullGarage.models,fullGarage.aveo,fullGarage.buses,road,trams,fullGarage.tram,vehicleGlass,o=>optic.compileAsync(o,sky.quality))
    fleet=gentle?await buildFleet(VehicleWorker,async()=>handoff?inSlices(assembly):finish(assembly)):finish(assembly)
    if(farSlots)farCars=finish(farTraffic(world,traffic.lanes,farSlots))
    fleetGroup.add(fleet.group)
    if(farCars)fleetGroup.add(farCars.group)
    if(gentle)await resumeLater()
    fitDriver(garageFleet.choices,pedestrian.riders)
    bodyGroup.add(pedestrian.body)
    armsGroup.add(pedestrian.arms)
    passersGroup.add(pedestrian.passers.group)
  }
  if(gentle)await resumeLater()
  const grass=lawns(district),rubbish=litter(world)
  const birds=new Birds(world,(x,z,r)=>scenery(x,z,r)||traffic.obstacle(x,z,r),device.mobile)
  scene.add(fleetGroup,passersGroup,grass.mesh,rubbish.mesh,birds.group)
  // Both lie under the snow.
  if(winter)grass.mesh.visible=rubbish.mesh.visible=false
  progress(75)
  let session:ReturnType<typeof multiplayer>
  let seeded=false,railed=false
  // Traffic driving on out of sight before an arrival, and the frames it has held.
  let preroll:ReturnType<Traffic['preroll']>|undefined,held=0
  let reference=false
  type View={yaw:number;pitch:number;fov:number}
  function arrive(p:Place,view?:View):[Place,View?]{
    if(p.id!=='damba'||view&&view!==damArrival)return [p,view]
    const {x,z,yaw}=damArrival
    return [{...p,p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},damArrival]
  }
  let cameraCut=0
  function jump(place:Place,pose?:View,prepared=false){
    if(offMap(place.p,city.bounds)){ui.toast(tr('Це місце в іншому місті. Туди їде потяг.'));return}
    cameraCut++;whole=true
    crowd.takeReleased()
    const [p,arrival]=arrive(place,pose)
    let view=arrival
    // Populate the destination before resolving its street furniture collisions.
    // Clear the old region before finding a free arrival. Seed again
    // only after the player has settled, including the initial car toggle.
    preroll=undefined
    traffic.cars=[];foot.people=[];trams.trams=[];seeded=false
    if(!prepared){
      district.update(...p.p,heading(p),sky.quality)
      district.load(Infinity,true)
    }
    player.place(p)
    player.protection.stop(performance.now())
    view??=arrivalView(p)
    if(view){player.yaw=view.yaw;player.pitch=view.pitch}
    session?.jump()
    pedestrian?.resetHeading(player.yaw)
    reference=!!view
    if(!prepared){cam.fov=view?.fov??62;cam.updateProjectionMatrix()}
  }
  // Only arrivals in free play get protection. A mission also positions
  // its driver with jump(), but needs active traffic from the first frame.
  function spawn(place:Place,pose?:View,prepared=false){
    jump(place,pose,prepared)
    player.protection.spawn()
  }
  // Load the arrival cell only after the static and streamed collision queries are live.
  // Gallery links refer to reviewed, walkable poses. Only use a known id
  // and keep a human eye height even for the low TV camera comparison.
  const key=location.hash.slice(1)
  const shared=parseView(key,city.bounds),spotLink=placeLink(key,world)
  const {prospect,layer,view:reviewed}=location.hash&&!shared&&!spotLink?(await import('./qaViews.ts')).findQaView(key,city.details):{prospect:undefined,layer:undefined,view:undefined}
  const view=shared?{...shared,id:'photo'}:reviewed
  const walk=key==='walk'?polyakWalk:key==='walk-back'?polyakWalk.slice().reverse():undefined
  const nearby=key==='walk-back'||view&&(view.z< -350||view.id.startsWith('route-'))?'april':'home'
  // Keep the public arrival as the map selection. The private pose belongs
  // only to the player and must never become a selected or shared map pin.
  const opening=!key&&!away&&!referenceCapture
  const range=(p:Place)=>layer?Math.hypot(p.p[0]-layer.x,p.p[1]-layer.z):Infinity
  const arrival=layer?city.places.reduce((a,b)=>range(a)<range(b)?a:b):
    city.places.find(p=>p.id===key)??city.places.find(p=>p.id===(opening?openingId:away?'station':nearby))??city.places[0]
  const boot:Place=walk?{...arrival,p:walk[0],target:walk[1]}:
    spotLink??preferred??(seasonSpot&&!shared?{...arrival,...facing(seasonSpot)}:assigned&&opening?{...arrival,...assigned}:view?{...arrival,p:[view.x,view.z],target:[view.x+Math.sin(view.yaw),view.z-Math.cos(view.yaw)]}:arrival)
  // Build only the landmarks within sight of the current arrival while the
  // worker and main thread prepare its district pages.
  const [first]=arrive(boot,view)
  const moving=drive?.player
  if(gentle)await inSlices(preparePalette())
  const prepared=moving?district.follow(moving,sky.quality):district.prepare(...first.p,heading(first),sky.quality)
  progress(78)
  const {group:sites,stream:landmarkStream}=landmarks(world),reflectBasin=basinReflections(sites,renderer)
  sites.matrixAutoUpdate=false
  sites.matrixWorldAutoUpdate=false
  let frozenLandmarks=0
  function freezeLandmarks(){
    if(sites.children.length===frozenLandmarks)return
    for(const child of sites.children){
      if(!child.matrixWorldAutoUpdate)continue
      child.updateMatrixWorld(true)
      child.traverse(o=>{o.matrixAutoUpdate=false})
      child.matrixWorldAutoUpdate=false
    }
    frozenLandmarks=sites.children.length
  }
  function landmarkReach(lens:number,aspect=cam.aspect){
    // Bound the far-plane corners even for wide FOVs and portrait/landscape switches.
    const corner=Math.tan(lens*Math.PI/360)
    return cam.far*Math.hypot(1,corner,corner*aspect)+18
  }
  const firstLandmarks=landmarkStream.prepare(moving?.x??first.p[0],moving?.z??first.p[1],
    landmarkReach(Math.max(71,view?.fov??0)))
  if(gentle)await inSlices(firstLandmarks)
  else finish(firstLandmarks)
  freezeLandmarks()
  const troupes=new T.Group().add(childTrain.group,stage)
  scene.add(sites,shore.mesh,troupes)
  if(gentle)await resumeLater()
  const showSpans=riverSpans(world,scene)
  if(gentle)await resumeLater()
  const showDam=dniproHes(world,scene)
  progress(82)
  player.people=(x,z,r,y)=>foot.obstacle(x,z,r,y)
  player.damage=district.damage
  district.damage.onBreak=prop=>{
    if(!crowd.following)foot.scatter(prop.x,prop.y,prop.z)
    if(player.cafe&&district.damage.tableDown(player.cafe.table))player.stand()
  }
  const vehiclesAt=(x:number,z:number,r:number)=>traffic.obstacle(x,z,r,undefined,player.y)||
    trams.obstacle(x,z,r,undefined,undefined,player.y)||childTrain.obstacle(x,z,r)
  player.trafficAt=(x,z,r)=>vehiclesAt(x,z,r)||foot.obstacle(x,z,r,player.y)
  player.vehicleTarget=(x,z,r)=>targetAt(world,district,player.ghost?[]:traffic.cars,x,z,r,player.ghost&&!crowd.following?ghostMovers:movers())
  player.pedestrianContact=(x,z,r,y)=>!player.ghost&&foot.vehicleContact(player,x,z,r,y)
  // Placement and walking still require an empty hull. Only actual driving
  // steps can trigger a pedestrian reaction after static clearance succeeds.
  if(drifts)player.drift=drifts.depth
  player.obstacle=(x,z,r,moving,climb)=>district.playerObstacle(x,z,r,climb)||landmarkObstacle(x,z,r,player.y,climb)||!!newYear?.solid(x,z,r)||loose.obstacle(x,z,r)||(!(moving&&player.ghost)&&vehiclesAt(x,z,r))||!!player.craft?.solid(x,z,r)||player.carSolid(x,z,r)||(!moving&&foot.obstacle(x,z,r))
  await prepared
  progress(85)
  if(handoff)await resumeLater()
  if(view){
    sky.hour=view.hour??14
    clock.hour=sky.hour
    if(shared)sky.weather=shared.weather
    else if('weather' in view&&view.weather==='Overcast')sky.weather='Overcast'
    sky.set()
  }
  // QA captures and reduced motion keep the eye steady while walking.
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,still=params.has('qa')||calm
  const frameCamera=followCamera(cam,still),swimCamera=swimView(calm)
  const effects=driveEffects(),tracks=tyreTracks(road,effects.spray),frost=winter?winterStreet(road):undefined
  const fluff=winter?undefined:poplarFluff(world)
  if(fluff)scene.add(fluff.group)
  if(frost)scene.add(frost.group)
  const club=clubMemory(scene)
  const drink=cafeDrink()
  scene.add(garageFleet.car,bodyGroup,armsGroup,tracks.mesh,effects.mesh,drink.group)
  const displays=handoff?await inSlices(shopDisplays()):undefined
  // Phones and the low preset keep the plain crowns at every distance.
  const fineCrowns=device.mobile?undefined:new FineCrowns()
  if(fineCrowns)scene.add(fineCrowns.group)
  const glazing=windowProbes(renderer,scene,world,glassMaterial,rooms,[bodyGroup,armsGroup,drink.group,garageFleet.car,birds.group,sky.drops,fleetGroup,passersGroup,troupes,grass.mesh,rubbish.mesh,tracks.mesh,effects.mesh,...(fluff?[fluff.group]:[]),...(fineCrowns?[fineCrowns.group]:[])],vehicleGlass,displays)
  const perf=connectPerf(telemetry,renderer,gpuTier,()=>sky.takeShadowMs(),()=>glazing.takeProbeMs())
  const frameCabin=cabinView(garageFleet.choices,glazing.road,still,renderer)
  if(pedestrian)frameCabin.hands(pedestrian)
  reflectCars(glazing.road)
  const showFineCrowns=(dt=1)=>{
    district.crownArrivals.update(dt)
    // At road speed the 11 m crossfade can last only three frames. Keep
    // the layered shoots and branches through the entire drive instead of
    // trading the silhouette for individual leaf clusters at each kerb.
    fineCrowns?.update(district.crowns,cam.position,!player.drive&&sky.quality>0&&!sky.reduced,dt)
  }
  const optic=optics(renderer,cam,scene,glazing.road,params.has('taa'),params.has('qa')&&!params.has('eye'))
  optic.begin(sky.quality)
  // Standing for a moment, in the menu, or still in the lobby.
  let movedAt=0
  const peerShaders=device.mobile?peerWarmup(o=>optic.compileAsync(o,sky.quality))
    :peerWarmup(o=>optic.prime(o,sky.quality),()=>ui.paused||performance.now()-movedAt>1500)
  const clues=pictureClues(world.city.places)
  telemetry?.clues(()=>clues.report(performance.now()))
  // The answers arrive a few frames late, so held test pictures go without.
  if(!params.has('qa')||params.has('hide'))optic.hidden=new HiddenDraws(renderer,scene,function*(){
    for(const page of district.pages.values())yield page.group
    yield sites
  })
  progress(88)
  const sun={dir:sky.dir,cloudTime:0,mist:0,color:sky.sun.color,rays:0,glow:0,disc:0,air:0,stops:0,haze:new T.Color(),lut:sky.atmosphereLut}
  let turnCompiling=false
  const prepareTurn=turnShaders(district.pages.values(),scene,
    material=>renderer.properties.has(material),mesh=>{
      turnCompiling=true
      void optic.compileAsync(mesh,sky.quality).catch(()=>{}).finally(()=>{turnCompiling=false})
    })
  const draw=(prepare?:()=>void,frame?:TemporalFrame)=>{
    sun.rays=sky.rays
    sun.glow=sky.glow
    sun.disc=sky.disc
    sun.stops=sky.stops
    sun.mist=sky.weather==='Mist'?.032:sky.weather==='Storm'?.018:sky.weather==='Rain'?.011:0
    sun.air=scene.fog instanceof T.FogExp2?sky.light*scene.fog.density*sky.clearAir:0
    if(scene.fog)sun.haze.copy(scene.fog.color)
    reflectBasin(cam,sky.dir,sky.light)
    wireRows.value=internal.y
    optic.internal=internal
    optic(sky.quality,1-sky.light,!sky.reduced&&wetRoads(),sun,prepare,frame)
  }
  let releaseWarmup:(()=>void)|undefined
  // Only an active driver needs the tiny background batches. Under the
  // opaque aerial canvas we can warm the two actual views in full draws.
  if(moving&&!window.zpArrival){
    // Select the actual opening vehicle before collecting shader variants.
    // A shared photograph can have a much narrower lens than a walk.
    // Match it before warming the visible materials and reflections.
    if(!moving.drive){cam.fov=drive.shared?.lens()??62;cam.updateProjectionMatrix()}
    const obscured=frameCamera(moving,false,0)
    garageFleet.frame(moving,!moving.drive||!obscured,0,road)
    cam.updateMatrixWorld()
    showSpans(moving.x,moving.z,sky.quality)
    showDam(cam.position.x,cam.position.z,sky.quality)
    if(!winter){grass.frame(cam);rubbish.frame(cam.position)}
    shore.frame(cam,sky,0)
    // Populate dynamic instance buffers for the warm camera. Reseed at
    // the actual takeover point, which can be several blocks farther on.
    if(handoff)await resumeLater()
    traffic.reset(moving);foot.reset(moving);trams.reset(moving)
    fleet?.update(cam,optic.hidden)
    pedestrian?.passers.update(foot,cam)
    updateLampGrid(district.heads,cam.position.x,cam.position.z)
    showFineCrowns()
    sky.frame(cam.position,0,moving,0,district.lamps,district.shadowRevision+landmarkStream.casters,true,false)
    await resumeLater()
    // The April scene already primed the real street materials. Compile
    // remaining variants without drawing over the active driving canvas.
    if(drive?.shared?.detailed&&moving.drive)await renderer.compileAsync(scene,cam)
    // Both mobile scenes share GPU memory during handoff. Upload only
    // textures in the chase view here. The catch-up pass below still
    // compiles the whole scene against the final output target.
    else releaseWarmup=await optic.warm(sky.quality,drive?.shared,ratio,true)
    traffic.cars=[];foot.people=[];trams.trams=[]
    progress(90)
    await district.follow(moving,sky.quality)
    await inSlices(landmarkStream.prepare(moving.x,moving.z,landmarkReach(Math.max(71,cam.fov))))
    freezeLandmarks()
    // The car can travel several blocks during warmup. Compile the new
    // pages against the actual output before relinquishing the controls.
    if(handoff&&sky.quality){
      frameCamera(moving,false,0)
      await optic.catchUp()
      await district.follow(moving,sky.quality)
    }
    if(device.mobile&&!sky.quality){
      await renderer.compileAsync(scene,cam)
      await inSlices(uniforms([...(renderer.info.programs??[])]))
      await district.follow(moving,sky.quality)
    }
  }
  if(moving&&!menu.open){
    // Stream collision cells before accepting the driver's pose. Street furniture
    // can occupy a spot that was clear in the low-detail survey.
    player.protection=moving.protection
    player.drive=moving.drive;player.pitch=moving.pitch;player.yaw=moving.yaw
    player.x=moving.x;player.z=moving.z;player.y=moving.y
    if(player.free(player.x,player.z,player.drive,player.yaw,player.ghost)){
      if(!moving.drive){player.resumeWalk(moving);player.keepCar(moving)}
      player.speed=moving.speed;player.gear=moving.gear;player.steer=moving.steer;player.side=moving.side
    }else if(!moving.drive){
      jump(boot,view)
    }else if(!player.recover()){
      spawn(boot,view);player.toggle('opening')
    }
    const floor=world.ground(player.x,player.z,player.y,player.drive)
    player.y=player.drive?floor:Math.max(floor,player.y)
    if(!moving.drive){
      const lens=drive.shared?.lens()
      if(lens){cam.fov=lens;cam.updateProjectionMatrix();reference=lens!==62}
      pedestrian?.resetHeading(player.yaw)
    }
  }else if(!await settle())await stand(boot)
  async function stand(place:Place){
    spotLink?followPlaceLink(player,spawn,spotLink):jump(place,view)
    if(walk||view||!opening)return
    if(personal?.drive===false||seasonSpot?.foot||player.toggle('opening'))player.protection.spawn()
    if(directStart){
      progress(90)
      await district.warmStart(player,sky.quality)
    }
  }
  function elsewhere(){return !!lobby?.picked&&!!picked&&!sameStart(lobby.picked,picked)}
  // The player has picked another place than the one built so far. True after a move.
  async function settle(){
    const start=lobby?.picked
    if(!start||!picked)return false
    const moves=elsewhere()
    picked=start
    if(!moves)return false
    personal=destinationOf(start)
    const street=personal?undefined:await spawnTask
    const place=personal?.place??(street?{...arrival,...facing(street)}:arrival)
    // In slices, because the lobby is still in use.
    await district.warmStart({x:place.p[0],z:place.p[1],yaw:heading(place),drive:true},sky.quality)
    await inSlices(landmarkStream.prepare(...place.p,landmarkReach(71)))
    freezeLandmarks()
    await stand(place)
    return true
  }
  const {landing,probe}=mapLanding(player,{bounds:city.bounds,district,heading,quality:()=>sky.quality,
    solid:(x,z,r,y)=>district.obstacle(x,z,r)||landmarkObstacle(x,z,r,y)||loose.obstacle(x,z,r)})
  function teleport(x:number,z:number,street:T.PerspectiveCamera,place?:Place){
    const driving=player.drive
    const spot=landing(x,z,place,true)
    if(!spot)return
    telemetry?.used('travel','overlook')
    if(place)telemetry?.used('place',place.id)
    const {x:px,z:pz,yaw:angle}=spot
    arrivalShot.stop()
    player.y=probe.y
    spawn({id:'map',name:place?.name??'',current:'',note:'',p:[px,pz],
      target:[px+Math.sin(angle),pz-Math.cos(angle)]},undefined,true)
    player.drive=driving
    player.rear=false
    player.pitch=driving?-.035:place?.id==='fireworks'?.01:.07
    player.y=world.ground(player.x,player.z,probe.y,driving)
    ui.atlas.goal=undefined
    ui.mode()
    street.fov=62
    streetObscured=followCamera(street,true)(player,false,0)
    if(inCabin(player,false)){
      garageFleet.frame(player,true,0,road)
      frameCabin(player,street,sky,0,performance.now()*.001,true)
    }
    return {x:player.x,y:player.y,z:player.z}
  }
  const garageNames=carNames(garageFleet.choices.map(c=>c.name))
  const ui:Controls=new Controls(player,sky,spawn,resize,arrival,garageNames,cam,traffic,{landing,teleport},district.prefetch)
  appMenu(document.querySelector('#settings .extras'))
  ui.fluff=fluff
  ui.onHorn=()=>{foot.horn(player);birds.horn(player)}
  if(drive){
    ui.receiveDrive(drive.thumb,drive.held,drive.keys,drive.timing)
    // Leave the last street frame in place until the full renderer draws.
    // Removing it here would expose an empty canvas during shader compilation.
    drive.stop()
    if(!cameraCut&&ui.traffic&&traffic.resume(player,drive.cars())){
      foot.reset(player);trams.reset(player);seeded=railed=true
    }
  }
  ui.drink=drink
  const smokes=smokeBreak(ui,scene,world,cam)
  // A roof link offsets only the lens. Leaving photo mode restores the
  // walkable arrival and its own heading instead of dropping from the roof.
  if(shared)ui.photo.restoreView(shared)
  else if(prospect?.photo&&view===prospect){
    const shot=prospect.photo
    ui.photo.toggle()
    cam.position.set(shot.x,world.height(shot.x,shot.z)+shot.height,shot.z)
    ui.photo.yaw=shot.yaw
    ui.photo.pitch=shot.pitch
  }
  const fireworks=newYear?new FireworkPlay(ui,scene,()=>session?.startFireworks()??false,galaPreview(params)):undefined
  const party=newYear?.festival(ui,scene,cam,()=>fireworks!.now(),yaw=>{
    player.yaw=yaw;player.view=0;player.pitch=0
    pedestrian?.resetHeading(yaw)
  },o=>optic.compileAsync(o,sky.quality))
  const celebrate=newYear?.spectators(world,foot.cast,scene)
  const visitors=cityDay?(await import('./cityDay/people.ts')).visitors(world,foot):undefined
  ui.onCityJoin=()=>fireworks?.welcome()
  ui.pictureLost=lost
  const rally=cityEvents(ui,scene,world,group=>optic.compileAsync(group,sky.quality),{fireworks,session:()=>session,busy:()=>!!games?.running,play:get=>games.play(get)})
  if(pedestrian)session=multiplayer(ui,crowd,scene,cam,garageFleet.choices,pedestrian.body,pedestrian.animations,scenery,surface,tracks.trace,peerShaders)
  // A change request draws one extra frame on I and copies it before the buffer is discarded.
  playerChanges(ui,garageFleet.choices.map(c=>c.name),()=>{draw();return canvas},jump)
  const watchDriving=drivingWatch(ui,traffic,crowd)
  const games=gameHost(ui,world,scene,cam,jump,traffic,foot.cast,group=>optic.compileAsync(group,sky.quality),on=>crowd.alone(on))
  player.nearbyCar=()=>fleet&&!games.running?nearbyCar(player,traffic,fleet.nearby,loose,crowd.drop):undefined
  const frameBus=takenBus()
  const riders=new Riders(world,(x,z,r)=>scenery(x,z,r)||traffic.obstacle(x,z,r)||trams.obstacle(x,z,r))
  player.nearbyTram=()=>fleet&&!games.running?nearbyTram(player,trams.trams):undefined
  ui.routeFleet=()=>fleet&&!games.running?trams:undefined
  ui.orderTram=(x,z)=>trams.order(x,z)
  const doors=ui.door=doorPlay(ui,scene,world,district,()=>sky.light)
  const trains=stationTrains(ui,city,calm,()=>games.running)
  let finds:ReturnType<typeof import('./discover/index.ts').discover>|undefined
  const pin=goalBeacon(scene,world,calm,group=>optic.compileAsync(group,sky.quality))
  const fairThings=new T.Group(),fairPlay=cityDay?new (await import('./cityDay/play.ts')).FairPlay(ui,fairThings,foot,g=>optic.compileAsync(g,sky.quality)):undefined
  const pastimes=new Pastimes(ui,{foot,fair:fairPlay,carAt:(x,z,y)=>traffic.carAt(x,z,.03,undefined,y),still:{world,obstacle:scenery},compile:g=>optic.compileAsync(g,sky.quality),cars:()=>fleet&&garageFleet.choices,
    party,fireworks:p=>fireworks?.deed(p)??party?.deed(p)??rally.deed(p),traffic:(x,y,z)=>y-world.ground(x,z,y)<2.4&&(traffic.obstacle(x,z,.03,undefined,y)||trams.obstacle(x,z,.03))})
  pastimes.group.add(fairThings)
  scene.add(pastimes.group)
  const hintFair=fairHint(ui,()=>ui.paused||ui.photo.active||games.running||ui.overlook.active||document.body.classList.contains('clean')||!!document.getElementById('loading'))
  // Everything else in the scene is static between streaming updates.
  // Boats follow the wall clock, so everyone sees the same river. Fixed
  // captures freeze them and other QA runs start from zero.
  const vessels=craftScene(player,ui,scene,district,{obstacle:scenery,
    busy:(x,z,r)=>traffic.obstacle(x,z,r)||trams.obstacle(x,z,r)||foot.obstacle(x,z,r),
    clock:now=>params.has('reference')?500:params.has('qa')?now*.001:Date.now()*.001%1e6,
    wait:params.has('qa'),compile:g=>optic.compileAsync(g,sky.quality),air:shore.uniforms,
    renderer,actors:[fleetGroup,passersGroup,bodyGroup,armsGroup,grass.mesh,rubbish.mesh,birds.group,shore.mesh,tracks.mesh,effects.mesh,...(fluff?[fluff.group]:[]),...(frost?[frost.group]:[]),drink.group,smokes.group,pastimes.group,troupes],
    complete:(x,z,r)=>district.paged(x,z,r)&&landmarkStream.settled(x,z,r)})
  watchReleases(()=>({x:player.x,z:player.z,yaw:player.yaw,foot:!player.drive&&!player.craft?.active,car:carIndex(player),coat:coatOf(player),craft:player.craft?.active}),ui)
  let gestures:ReturnType<typeof gesturePose>|undefined
  let throwing:ReturnType<typeof stoneArm>|undefined
  // Hourly Super Cup 2010 match at Slavutych Arena (or ?matchday dev override).
  let matchday:import('./matchday/index.ts').Matchday|undefined,matchdayLoading=false
  const swimmers=swimScene(vessels.group,ui,g=>optic.compileAsync(g,sky.quality))
  const sessionGroup=new T.Group()
  scene.add(sessionGroup)
  if(session)sessionGroup.add(session.group)
  sky.cacheShadows(renderer,[birds.group,vessels.group,fleetGroup,passersGroup,bodyGroup,garageFleet.car,sessionGroup,troupes])
  // Wrap the installed cache so visibility returns before either sun pass.
  optic.drawCity=cityPass(renderer,scene,cam)
  // Build the traffic fleet, pedestrians and multiplayer beside the first city
  // frames. Compile shaders offscreen before revealing, so that a connection too
  // slow for the opening view still gets them without a stall while driving.
  const turn=lifeTurn()
  // Other players appear with the traffic. Their bodies need the same shaders,
  // and a phone that opened early would build them all in one frame.
  let othersDrawn=!lifeModels
  async function cityLife(models:ReturnType<typeof loadLife>){
    const [rest,ped]=await models
    // The shared city needs no traffic to be ready. Until it is seeded, this
    // player is not offered as a host.
    const enter=()=>{
      session=multiplayer(ui,crowd,scene,cam,garageFleet.choices,ped.body,ped.animations,scenery,surface,tracks.trace,peerShaders)
      if(session)sessionGroup.add(session.group)
      warmInLobby()
    }
    // The server and playing solo are picked together with the place.
    const join=turn.byOpening(lobby?()=>void lobby.place.then(enter).catch(error=>{
      console.warn('Shared city',error)
      telemetry?.fault('traffic',error)
    }):enter)
    await resumeLater()
    fitDriver(garageFleet.choices,ped.riders)
    if(mobileFast)await resumeLater()
    const assembly=fleetSteps(world,traffic,rest.classic,ped.riders,rest.models,rest.aveo,rest.buses,road,trams,rest.tram,vehicleGlass,o=>optic.compileAsync(o,sky.quality))
    const built=await buildFleet(VehicleWorker,()=>inSlices(assembly))
    if(mobileFast)await resumeLater()
    const far=farSlots?await inSlices(farTraffic(world,traffic.lanes,farSlots)):undefined
    await resumeLater()
    fleetGroup.visible=false
    bodyGroup.visible=false
    passersGroup.visible=false
    fleetGroup.add(built.group)
    if(far)fleetGroup.add(far.group)
    bodyGroup.add(ped.body)
    armsGroup.add(ped.arms)
    frameCabin.hands(ped)
    passersGroup.add(ped.passers.group)
    ped.resetHeading(player.yaw)
    if(mobileFast)await resumeLater()
    // Pre-upload textures and compile shaders in tiny slices against the
    // active HDR render target before revealing, so the first traffic frame
    // does not stall on getProgramInfoLog or texSubImage2D.
    const meshes:T.Object3D[]=[],textures=new Set<T.Texture>()
    const groups=[fleetGroup,bodyGroup,passersGroup]
    for(const group of groups){
      group.traverse(o=>{
        if(!(o instanceof T.Mesh||o instanceof T.Points))return
        if(!mobileFast)meshes.push(o)
        const mats=Array.isArray(o.material)?o.material:[o.material]
        for(const m of mats)if(m)for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v)
      })
    }
    for(const tex of textures){
      renderer.initTexture(tex)
      await resumeLater()
    }
    // Submit them all, then wait once: the driver builds shaders side by side,
    // several times faster than one after another.
    // Three scans the whole city for lights per compile call. While the
    // loading view covers the phone, submit each complete group once.
    const late=mobileFast&&await turn.wait()
    if(late){
      await new Promise(resolve=>setTimeout(resolve,1500))
      const unfinished=await buildInTurn(groups,mesh=>optic.compileAsync(mesh,sky.quality),resumeLater)
      if(unfinished)telemetry?.fault('traffic',unfinished)
    }else if(mobileFast)meshes.push(...groups)
    const building:Promise<unknown>[]=[]
    for(let i=0;i<meshes.length;i++){
      building.push(optic.compileAsync(meshes[i],sky.quality).catch(()=>{}))
      if(i%2===1)await resumeLater()
    }
    await Promise.all(building)
    await resumeLater()
    // The street has been empty so far. Bring the traffic up to speed out of
    // sight, unless the player jumps elsewhere or joins a shared city.
    // A session that joined early may already follow somebody's street.
    const cut=cameraCut,own=!crowd.following
    if(own)await inSlices(traffic.preroll(player))
    if(mobileFast)await resumeLater()
    if(own&&ui.traffic&&cut===cameraCut&&!crowd.following){
      foot.reset(player)
      if(mobileFast)await resumeLater()
      trams.reset(player)
    }
    if(mobileFast)await resumeLater()
    seeded=own&&ui.traffic&&cut===cameraCut&&!crowd.following
    if(!seeded){traffic.cars=[];foot.people=[];trams.trams=[]}
    fleetGroup.visible=true
    bodyGroup.visible=true
    passersGroup.visible=true
    pedestrian=ped
    fleet=built
    farCars=far
    if(mobileFast)await resumeLater()
    join()
  }
  const accountReturn=params.get('account')
  const dueLesson=directStart&&!away&&lessonDue(firstVisit)
  const shouldPromptArrival=!lobby&&directStart&&opening&&!atHome&&!seasonSpot&&player.drive&&!params.has('trial')&&!params.has('friend')&&
    accountReturn!=='connected'&&accountReturn!=='ready'&&accountReturn!=='error'
  let revealed=false,arrivalPrompted=false
  let entered=!lobby
  // While the player is still choosing, nobody sees the pauses. Once they have
  // pressed the button, the work must not hold the opening of the city.
  let choosing=!!lobby,tried:Lobby['wish']={}
  void lobby?.ready.then(()=>{choosing=false})
  function warmInLobby(){if(!device.mobile&&choosing)void session?.warmAhead(()=>choosing)}
  const lobbyRide=new LobbyRide(ui,player)
  function openArrivalSetup(){
    if(arrivalPrompted||!shouldPromptArrival)return
    arrivalPrompted=true
    // Opening the garage releases held controls. A player who already drove
    // off on the loading street has chosen to continue in that car.
    const underway=drive&&(Math.abs(player.speed)>.1||ui.keys.has('Nitro')||keyDrive(ui.keys).f!==0||drive.thumb.id!==undefined)
    if(underway||ui.paused||ui.overlook.active||ui.photo.active||menu.open||games.trial||document.querySelector('#playerAccount[open]')){
      if(dueLesson)ui.firstRide()
      return
    }
    // Keep any ghost-overlapping traffic car out of the showroom foreground.
    traffic.cars=traffic.cars.filter(c=>Math.hypot(c.x-player.x,c.z-player.z)>9)
    ui.openArrivalSetup(()=>{if(dueLesson)ui.firstRide()})
  }
  function startRevealWork(){
    revealed=true
    turn.opened()
    trains.reveal()
    const startDiscover=()=>void import('./discover/index.ts').then(m=>{finds=m.discover(ui,scene,cam,calm,()=>games.running)}).catch(error=>{telemetry?.fault('discover',error)})
    if(!town)setTimeout(startDiscover,mobileFast?1500:0)
    if(lobbyRide.picked)void lobbyRide.introduce()
    if(dueLesson){
      // Standalone skips launch.ts, including its returning-player flag.
      try{localStorage.setItem('zp-played','1')}catch{/* session only */}
    }
    if(params.has('trial')&&directStart)void games.startTrial()
    else if(shouldPromptArrival){
      if(!arrivalShot.active)openArrivalSetup()
    }else if(picked?.map){
      // The interface has no size until the loading screen is gone, and the map would open empty.
      const openMap=()=>{document.querySelector('body>#loading')?requestAnimationFrame(openMap):document.getElementById('openMap')!.click()}
      openMap()
    }else if(dueLesson&&(!lobbyRide.picked||lobbyRide.riding))ui.firstRide()
    if(picked?.own&&!personal)ui.toast(tr('Немає вільного місця поруч. Оберіть інший старт.'))
    groundQueue.activate()
    if(!lifeModels&&mobileFast)setTimeout(startLeafNormals,1500)
  }
  // The first two city frames can run while the worker simplifies vehicles.
  // Wait for its distance tiers too, so the first drive can use them.
  const life=lifeModels&&Promise.race([turn.postponed,Promise.all([
    cityLife(lifeModels).finally(()=>{othersDrawn=true}).then(()=>mobileFast?fleetReady():undefined),
    mobileFast?startLeafNormals():undefined
  ]).catch(error=>{
    // The city stays playable without traffic, so nothing else would tell.
    console.warn('Background vehicle preload failed',error)
    telemetry?.fault('traffic',error)
  })])
  if(walk)ui.atlas.guideWalk(walk)
  const arrivalShot=drive?.shot??arrivalCamera(directStart&&opening&&!atHome&&player.drive,()=>ui.overlook.active,undefined,reason=>{
    if(revealed&&(reason==='complete'||reason==='skip'))openArrivalSetup()
  })
  ui.arriving=()=>arrivalShot.active||(shouldPromptArrival&&!arrivalPrompted&&!revealed)
  const showroom=showroomCamera(sky.calm)
  // A slow download or worker must not hold the loading screen indefinitely.
  const lifePatience=10_000
  // The frame that opens the city. While life is pending only two are drawn.
  let opens=life?Infinity:2
  if(!params.has('qa')&&!reference)trackPlayRewards(()=>{
    if(frames<opens||menu.open||ui.paused||ui.overlook.active||ui.photo.active||ui.away?.()||lost())return
    const driving=player.drive&&!player.trip&&!player.borrowed?.bus&&!vessels.active&&!ui.rides?.seat
    return {x:player.x,z:player.z,cut:cameraCut,car:driving?garageNames[carIndex(player)]??'':''}
  })
  // Races, clubs, halls and the fair are not places to come back to.
  // Someone who leaves over the river comes back to the bank they left.
  let bank:{p:[number,number];yaw:number}|undefined
  if(!town&&!params.has('qa')&&!reference&&!cityDay)keepVisit(()=>{
    if(frames<opens||!revealed||games.trial||ui.photo.active||ui.overlook.active||lost())return
    if(player.inClub||player.belowStreet||player.passage||player.swim||player.ride)return
    const craft=player.craft?.active,service=player.borrowed?.bus?.service,index=carIndex(player)
    const coat=player.borrowed?.bus?0:coatOf(player)
    if(!bank||!world.wet(player.x,player.z))bank={p:[player.x,player.z],yaw:player.yaw}
    const tram=player.trip?.tram?.driver
    return {...bank,foot:!player.drive&&!tram&&!craft,season,weather:sky.weather,hour:sky.hour,
      car:garageNames[index],colour:colours[coat-1]?.id,ride:craft??(tram?'tram':service&&tourOf(service)),
      street:world.street(player.x,player.z,true,true).edge?.r.name}
  })
  // The first frames ask for a hundred shaders. Drawing at once would build
  // them one by one, so draw what is ready behind the loading picture, wait
  // for the rest to build side by side and draw the same frame again.
  const bootStart=performance.now()
  let buildingEnds=bootStart+60_000
  const linkWait=shaderWait()
  telemetry?.holding(linkWait.fields)
  // Cap initial landmark wait before frame 0 so a slow landmark cannot hang #loading on mobile.
  const landmarkEnds=bootStart+(device.mobile&&!params.has('qa')?3000:60_000)
  // Script time of the last drawn frame, in seconds.
  let script=0,renderSec=0,birdDt=0,birdSkip=false,footDt=0,fxDt=0,fxMoved=0
  const standList:RiderStand[]=[],qualityNames=['low','medium','high'] as const,streetState={people:foot.people,riders:foot.riders,following:false,hide:crowd.hide}
  let settling=0,last=performance.now(),frames=0,streetObscured=false,landmarkCut=-1,wasHigh=false,holidayLast=false
  // Skip redundant GPU renders after 45 static paused frames (idle pacing).
  const idleMatrix=new T.Matrix4(),idleNow=new T.Matrix4()
  const requestForm=document.getElementById('changeRequest') as HTMLDialogElement|null
  let formDrawn=0,formWidth=0,formHeight=0
  let idleFrames=0,idleHour=NaN,idleWeather='',idleWidth=0,idleHeight=0,idleCar=-1
  const stats={frames:0,dt:0,draws:0,triangles:0}
  let keyCut=-1,keyWeather='',keyHour=-1,keyPhoto=false,keySeated=false,keyPaused=false,keyAerial=false,frameKey=''
  const temporalFrame:TemporalFrame={key:'',seconds:0,reduced:false,blur:false,high:false,cut:0}
  // Only an explicit QA replay owns the clock. Pause between batches while Chrome
  // hands pixels to disk so slow writes never skip a simulation step.
  type Replay={step?:number;hold?:boolean;pose?:()=>void;capture?:(canvas:HTMLCanvasElement)=>void}
  const replay:Replay|undefined=params.has('qa')&&params.has('reel')?{}:undefined
  const ambientBefore=new T.Color()
  function render(now:number){
    if(replay?.hold){requestAnimationFrame(render);return}
    if(replay?.step)now=last+replay.step
    // Discarded upload sources cannot be restored. Stop streaming while the retry is up.
    if(lost())return
    if(streetOwnsSize){streetOwnsSize=false;resize()}
    // Do not finish the shaders of a street that the player has just turned down.
    if(!entered&&frames<opens&&elsewhere()){
      void settle().then(()=>{
        last=performance.now()
        buildingEnds=Math.max(buildingEnds,last+60_000)
        nextFrame()
      }).catch(failStartup)
      return
    }
    const active=frames>=opens&&!params.has('qa')&&!reference&&!menu.open&&!ui.paused&&!document.hidden
    if(pacer.shouldSkip(now,active)){requestAnimationFrame(render);return}
    const frameStart=performance.now()
    const elapsed=(now-last)/1000;last=now
    const rehearsal=frames<opens&&(now<buildingEnds||mobileFast&&shaders.finished),incomplete=leftOut(renderer)
    if(rehearsal)shaders.active=true
    shaders.share=rehearsal&&choosing?40:Infinity
    // In play release at most one newly linked program per frame so macOS Metal
    // never stacks multiple synchronous PSO compiles into one GPU flush.
    // Right after a jump nobody minds that flush: while one is missing, the full shadow map is drawn again.
    if(whole)settling=10
    // Loading starts them in time-limited batches, smaller while the lobby takes presses.
    if(rehearsal)shaders.rehearse(choosing,mobileFast)
    else if(settling-->0)shaders.frame(mobileFast?4:Infinity,mobileFast?2:Infinity)
    else shaders.frame(1.5,1)
    const p=player,dt=clamp(elapsed,0,.10),x=p.x,z=p.z
    ui.frame(dt,now,traffic.cars,trams.heard)
    const holiday=(!params.has('qa')||params.has('fireworks'))&&(fireworks?.schedule()??false)
    if(holiday!==holidayLast){
      grass.mesh.visible=rubbish.mesh.visible=!winter&&!holiday
    }
    if(holiday||holidayLast)sky.newYear(holiday,fireworks?.manualWinter)
    pastimes.temporarySnow=holiday
    holidayLast=holiday
    games.frame(dt,Math.max(0,elapsed))
    frameBus(player,traffic,ui.paused?0:dt)
    finds?.frame(dt)
    // A game and a set walk mark their own way.
    pin(games.running||ui.atlas.walk?undefined:ui.atlas.goal,ui.paused?0:dt)
    // Driving can keep the queue busy for the whole trip. Count those
    // frames, but discard menu time before the early return below.
    const prevScale=budget.scale,prevReduced=budget.reduced
    budget.pace(pacer.locked)
    // Judge native pixels separately. Mixing their slower cadence into the
    // base window could cut effects and resize the canvas at the same stop.
    const changed=budget.sample(elapsed,active&&graphicsPrefs.adaptive&&!retina.native,script,Math.max(0,script-renderSec))
    const retinaChanged=active&&adaptive&&retina.sample(elapsed,p.drive?p.speed:0,budget.reduced)
    if(graphicsPrefs.adaptive&&(budget.exhausted||budget.headroom)&&!reference&&!ui.photo.active&&!ui.overlook.active&&qualityFallback(budget.exhausted,sky,budget,resize)){/* shifted medium<->low */}
    else if(changed||retinaChanged){
      if(prevScale>1&&budget.scale<prevScale)pacer.release()
      if(budget.reduced!==prevReduced)sky.reduce(budget.reduced)
      if(budget.reduced!==prevReduced||(retinaChanged||budget.scale!==prevScale)&&ratio()!==shownRatio)resize()
    }
    // Keep the first frames for loading, then skip GPU work behind the opaque
    // menu. Nothing is drawn meanwhile, so spend those frames on the rest of
    // the neighbourhood: play then starts on a complete view.
    if(menu.open&&!ui.overlook.active&&frames>=2){
      whole=true
      district.load(12)
      landmarkStream.load(p.x,p.z,landmarkReach(Math.max(71,cam.fov)),4,250)
      freezeLandmarks()
      requestAnimationFrame(render);return
    }
    // The request form covers the city while the player types. A full frame, or
    // loading a queued page, between two letters is what a slow phone feels as lag.
    if(!holiday&&requestForm?.open&&ui.paused&&frames>=opens&&!params.has('qa')&&canvas.width===formWidth&&canvas.height===formHeight&&now-formDrawn<1000){
      requestAnimationFrame(render);return
    }
    formDrawn=now;formWidth=canvas.width;formHeight=canvas.height
    if(!holiday&&ui.paused&&(!showroom.active||sky.calm)&&!ui.overlook.active&&!ui.photo.active&&!params.has('qa')&&frames>=2&&!district.queue.length){
      idleNow.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
      const currentCar=carIndex(p)
      const still=idleNow.equals(idleMatrix)&&sky.hour===idleHour&&sky.weather===idleWeather&&!sky.turning
        &&canvas.width===idleWidth&&canvas.height===idleHeight&&currentCar===idleCar
      idleMatrix.copy(idleNow);idleHour=sky.hour;idleWeather=sky.weather
      idleWidth=canvas.width;idleHeight=canvas.height;idleCar=currentCar
      idleFrames=still?idleFrames+1:0
      if(idleFrames>45&&idleFrames%12!==0){requestAnimationFrame(render);return}
    }else idleFrames=0
    // Curated photo angles stay fixed until gameplay resumes.
    if(reference&&(p.drive||p.trip?.tram||Math.abs(p.speed)+Math.abs(p.side)>.1||Math.abs(p.vertical)>.15)){
      reference=false
      cam.fov=62;cam.updateProjectionMatrix()
    }
    // Stream for the camera's heading, which differs from the body when
    // looking around, riding transit or looking behind the car. Photo mode
    // streams around its own free camera.
    const photo=ui.photo,overlook=ui.overlook.active?ui.overlook:undefined
    const driving=p.drive&&!vessels.active&&!overlook&&!photo.active
    if(overlook){
      overlook.prepare(dt)
      district.updateOverlook(overlook.view,overlook.viewFocus,[p.x,p.z],sky.quality,overlook.flying,overlook.landingCandidate)
    }else if(photo.active)district.update(cam.position.x,cam.position.z,photo.yaw,sky.quality)
    else{
      const travel=driving?p.yaw+(p.speed<-.15?Math.PI:0):p.trip?p.yaw:undefined
      district.update(p.x,p.z,p.yaw+(p.drive&&p.rear?Math.PI:p.view),sky.quality,travel,vessels.altitude,budget.relief.reach,vessels.flying,driving,budget.relief.ring)
      if(frames>2&&dt>0&&!ui.paused&&!document.hidden){
        const car=p.trip?.car
        district.prefetchTravel(p.x,p.z,car?car.u*car.speed:(p.x-x)/dt,car?car.v*car.speed:(p.z-z)/dt)
      }
    }
    // Keep new uploads out of the controller swap. follow() already
    // guaranteed the collision cells at the final pose.
    const load=applyAdaptiveLoad(params.has('qa')?0:budget.reliefLevel,traffic,foot,session)
    if(!handoff||frames>0){
      if(driving)district.loadDrive(p.speed,dt,false,load.driveCap)
      else district.load(overlook?5:1.2)
    }
    const sight=overlook?.view??cam,origin=overlook||photo.active?sight.position:p
    const landmarkReady=landmarkStream.load(origin.x,origin.z,landmarkReach(sight.fov,sight.aspect),overlook?3:1.6,frames?250:0)
    freezeLandmarks()
    if(overlook){
      const ready=district.showOverlook()&&(landmarkReady||district.mapped)
      overlook.frame(ready)
      if(!ready){requestAnimationFrame(render);return}
    }else if(landmarkCut!==cameraCut&&!landmarkReady&&(frames>=opens||now<(frames===0?landmarkEnds:buildingEnds))){
      nextFrame();return
    }
    landmarkCut=cameraCut
    const seen=vessels.seen(p)
    traffic.stands=stands=vessels.stands
    clock.hour=sky.hour
    // A follower mirrors the host's traffic. It reseeds its own when the host goes.
    if(ui.traffic&&fleet&&pedestrian&&crowd.following){
      if(!ui.paused&&!referenceCapture)crowd.frame(dt,now)
      // Nobody sends trams, so every player keeps their own.
      if(!railed)trams.reset(p)
      else if(!ui.paused&&!referenceCapture)trams.frame(seen,dt)
      railed=true
      seeded=false;preroll=undefined
    }else if(ui.traffic&&fleet&&pedestrian){
      if(!seeded){
        // Fixed captures keep the seeded spots. After a cut hold the last picture
        // for the few frames the traffic needs, at most five. With a picture
        // already moving, as in a map flight, spend a little of every frame.
        const previous=crowd.takeReleased()
        let ready=referenceCapture
        if(ready)traffic.reset(p)
        else if(previous&&traffic.resume(p,previous))ready=true
        else{
          if(!preroll){preroll=traffic.preroll(p);held=0}
          const hold=whole&&!overlook
          ready=runFor(preroll,!frames?Infinity:hold?12:3)
          if(!ready&&hold){
            if(++held<5){nextFrame();return}
            preroll.return();ready=true
          }
        }
        if(ready){foot.reset(p);trams.reset(p);seeded=railed=true;preroll=undefined}
      }else if(!ui.paused&&!referenceCapture){
        const n=Math.min(load.substeps,Math.ceil(dt/(device.mobile?.065:.04)))
        for(let i=0;i<n;i++)traffic.frame(seen,dt/n,slippery(sky.weather))
        if(device.mobile&&budget.reliefLevel>=1&&!photo.active&&(frames&1)===1)footDt+=dt
        else{foot.frame(seen,dt+footDt,slippery(sky.weather));footDt=0}
        trams.frame(seen,dt)
      }
    }else if(seeded||railed||preroll){crowd.takeReleased();preroll=undefined;traffic.cars=[];foot.people=[];trams.trams=[];seeded=railed=false}
    if(!ui.paused&&!referenceCapture&&!crowd.following){
      const n=Math.min(load.substeps,Math.ceil(dt/.04))
      for(let i=0;i<n;i++)loose.frame(seen,dt/n,slippery(sky.weather))
    }
    watchDriving(p,dt,driving&&!games.running&&!traffic.worn&&!p.trip&&!referenceCapture&&!reference,
      ui.paused||document.hidden)
    streetState.people=foot.people;streetState.riders=foot.riders;streetState.following=crowd.following;streetState.hide=crowd.hide
    if(!ui.traffic)riders.clear(streetState)
    else if(fleet&&pedestrian&&!referenceCapture&&!ui.paused)riders.frame(seen,collectStands(standList,p.drive?p.borrowed?.bus:undefined,traffic.cars,trams.trams),streetState,dt)
    if(p.trip&&!ui.paused){
      if(!p.trip.tram){followService(p);ui.checkExit()}
      else if(!followTram(p,trams.trams))ui.mode()
      else if(p.trip.tram.passenger)ui.checkExit()
    }
    const qualityPreset=qualityNames[sky.quality??1],playView=budget.reduced?'reduced':qualityPreset,playing=frames>=opens&&!menu.open&&!ui.paused&&!document.hidden&&!referenceCapture,stepMoved=Math.hypot(p.x-x,p.z-z)
    telemetry?.frame(elapsed,playing,stepMoved,p.trip||vessels.active?'ride':p.drive?'drive':'walk',
      p.trip?p.trip.tram?'tram':'bus':vessels.active??(p.drive?garageFleet.choices[p.model]?.name:'foot'),
      playView,{script,steps:budget.steps,render:renderSec,draws:stats.draws,tris:stats.triangles,preset:qualityPreset})
    perf.frame(elapsed,playing,qualityPreset,playView,stats.draws,stats.triangles)
    // Keep the same phase clock when traffic is disabled. Paused and
    // reference frames remain frozen, including newly streamed signals.
    // The clock uses real elapsed time, not the 0.1 s physics clamp, so slow
    // devices keep pace; the 1 s cap drops gaps after a hidden tab.
    if(!holiday&&!games.trial&&!referenceCapture&&!params.has('qa')&&!reference&&!ui.paused)ui.passTime(Math.min(elapsed,1))
    const breeze=(!ui.paused||!!overlook)&&!referenceCapture&&!params.has('reference')
    if(breeze)advanceWind(dt,raining(sky.weather))
    if(world.signals){
      if(!ui.traffic&&!ui.paused&&!referenceCapture)world.signals.time=(world.signals.time+dt)%period
      signalTime.value=world.signals.time
    }
    const speedChase=!ui.steady&&!still&&!inCabin(p,false),dynamicChase=speedChase&&!ui.touch
    if(!ui.paused)ui.gesture.frame(p,now,!!ui.smoke?.lit||!!pastimes.inHand)
    const tilt=p.drive&&(beamLevel(1-sky.light)>0||sky.turning)?clamp((world.ground(p.x+Math.sin(p.yaw)*2,p.z-Math.cos(p.yaw)*2,p.y,true)-p.y)/2,-.21,.21):0
    if(!overlook&&!photo.active)streetObscured=vessels.craft?.view(cam,p,ui.paused?0:dt)||games.look(dt,
      swimCamera(cam,p,ui.paused?0:dt,frameCamera(p,referenceCapture||reference,ui.paused?0:dt,!!traffic.worn,speedChase,ui.touch)))
    if(matchday&&!overlook&&!photo.active&&matchday.chase(cam,p))streetObscured=false
    showroom.setActive(ui.arrivalOpen()&&p.drive&&!overlook&&!photo.active&&!games.running)
    const showingCar=!overlook&&!photo.active&&showroom.frame(cam,p,dt)
    const obscured=showingCar?false:overlook?overlook.nearStreet&&streetObscured:photo.active?!!p.trip||!!vessels.active||!p.drive&&photo.inside(p):streetObscured
    if(!overlook){
      if(games.trial||photo.active||ui.paused||!p.drive||p.rear)arrivalShot.stop()
      // First warm the chase view behind the flight, then draw the matching
      // overhead view. Keep the descent clock stopped until both are ready.
      else if(frames||!window.zpArrival)arrivalShot.frame(cam,p,frames<opens?0:dt)
    }
    // Position the lens after follow/cabin controls and before camera-dependent lighting.
    replay?.pose?.()
    doors.frame(dt)
    club(p.inClub&&!p.room,p.y,ui.paused?0:dt,sky.light)
    showSpans(p.x,p.z,sky.quality)
    showDam(cam.position.x,cam.position.z,sky.quality)
    const stagger=budget.reliefLevel>=2&&!referenceCapture&&!photo.active,even=(frames&1)===0
    if(!winter&&!holiday&&(!stagger||even)){grass.frame(cam);rubbish.frame(cam.position)}
    drink.frame(ui.paused?0:dt,photo.active&&p.seat?p.seat.yaw:p.yaw,photo.active?0:p.pitch)
    resetSparks()
    party?.restore()
    gestures?.restore()
    throwing?.restore()
    smokes.restore()
    matchday?.restore()
    pedestrian?.frame(p,!obscured&&!p.trip,photo.active?0:dt,p.x-x,p.z-z,drink)
    smokes.frame(pedestrian??gestureModel,ui.paused||photo.active?0:dt,!!overlook,p.x-x,p.z-z)
    if(!matchday&&!matchdayLoading&&pedestrian&&(matchdayForced||Math.hypot(p.x-arenaCentre[0],p.z-arenaCentre[1])<crowdReach())){
      matchdayLoading=true
      const walker=pedestrian
      void import('./matchday/index.ts').then(m=>{matchday=m.matchday({scene,renderer,world,walker,parent:armsGroup,pastimes,calm,stats,play:games.play,modes:()=>ui.modes})})
        .catch(error=>{matchdayLoading=false;console.warn('Matchday did not load',error)})
    }
    matchday?.frame(ui.paused?0:dt,cam,p)
    if(!overlook&&!photo.active)matchday?.hold(cam,p)
    const stone=ui.pebble
    if(!ui.paused)stone.tick(dt)
    if(!ui.paused)pastimes.frame(dt,now,cam)
    const inHand=pastimes.inHand??party?.inHand
    if((inHand||stone.holding!==undefined||stone.gesture<.48)&&pedestrian&&!overlook&&!photo.active&&!p.drive&&!p.swim&&!p.seat&&smokes.state.stage==='out'){
      throwing??=stoneArm(pedestrian.body,pedestrian.arms,armsGroup)
      throwing.pose(inHand?.game??stone,cam,now,inHand?.thing)
    }
    if(pedestrian?.body.visible&&(ui.gesture.move||gestures?.active)){
      gestures??=gesturePose(pedestrian.body)
      gestures.apply(ui.gesture.move,ui.paused?0:dt)
    }
    fairPlay?.frame(ui.paused?0:dt,now)
    hintFair(dt)
    party?.frame(pedestrian?.body)
    const crashFx=!calm&&!sky.reduced&&sky.quality>0&&!photo.active&&!overlook
    tracks.update(p,ui.paused?0:dt,slippery(sky.weather),crashFx&&!device.mobile)
    if(stepMoved>.02)movedAt=performance.now()
    district.damage.frame(p)
    newYear?.frame(now*.001,cam.position,district.heads)
    fireworks?.frame(ui.paused,cam.position,dt)
    rally.frame(ui.paused)
    ui.modes?.frame(ui.paused,dt)
    if(fireworks)celebrate?.(cam.position,ui.paused?0:dt,fireworks.gathering,fireworks.looking,winter||holiday)
    visitors?.(cam,p,ui.paused?0:dt)
    const mobPace=device.mobile&&budget.reliefLevel>=1&&!photo.active&&!referenceCapture&&(frames&1)===1
    if(mobPace){fxDt+=dt;fxMoved+=stepMoved}
    else{
      const adt=dt+fxDt,amoved=stepMoved+fxMoved;fxDt=fxMoved=0
      drifts?.frame(cam.position);fluff?.frame(cam.position,p,traffic.cars,breeze&&!calm?adt:0,ui.poplarFluff,sky.light,sky.dir,canvas.height,breeze?adt:0)
      frost?.frame(p,ui.paused||photo.active?0:adt,amoved,pedestrian?.heading??p.yaw,sky.light,!!pedestrian?.body.visible,foot.people,traffic.cars)
      if(winter)snowTrail.flush(renderer)
    }
    const seated=inCabin(p,!!overlook&&!overlook.nearStreet||photo.active||referenceCapture||reference||showingCar)
    // First person hides the walker, but the parked car stays in the world.
    const streetBody=fleet&&p.borrowed&&!traffic.worn&&!seated&&(!p.drive||!obscured)?p:undefined
    garageFleet.frame(p,!streetBody&&!traffic.worn&&(!p.drive||seated||!obscured),ui.paused?0:dt,road,dynamicChase)
    frameCabin(p,cam,sky,ui.paused?0:dt,now*.001,seated,!!overlook,ui.rides?.seat?.place)
    // The cloth spans only a few pixels past 2 km. Skip buffer uploads there.
    if(!mobPace&&Math.hypot(cam.position.x-unityFlagpole[0],cam.position.z-unityFlagpole[1])<(device.mobile?600:2000))
      updateUnityFlag(now*.001)
    vessels.frame(cam,sky,ui.paused?0:dt,now)
    const aerial=overlook?.aerial??0,mapFocus=aerial>0?overlook?.focus:undefined
    sky.photo=photo.active||aerial>0
    const mapHeight=district.mapped&&mapFocus?cam.position.y-mapFocus.y:0
    mapShadow.reach=mapReach(mapHeight)
    if(!stagger||!even)updateLampGrid(district.heads,cam.position.x,cam.position.z)
    updateLampStreaks(district.heads,cam,world);showFineCrowns(referenceCapture?1:dt)
    sky.frame(cam.position,now*.001,p,tilt,newYear?.lamps(district.lamps,cam.position)??district.lamps,district.casters+landmarkStream.casters,
      !!vessels.active||!!pedestrian?.body.visible||garageFleet.car.visible||!!session?.group.children.length||(traffic.cars.length>0||foot.people.length>0||trams.trams.length>0)&&!referenceCapture&&!ui.paused,!district.queue.length,breeze,cam.fov,mapFocus,district.nearCasters+landmarkStream.casters)
    // The close sun fades out 80 m from the eye. Redraw its map for the street.
    if(mapHeight>90)sky.sun.shadow.needsUpdate=false
    else if(wasHigh)sky.sun.shadow.needsUpdate=sky.sun.castShadow
    wasHigh=mapHeight>90
    partLimit.value=photo.active||overlook?0:Math.max(budget.relief.parts,device.mobile&&!referenceCapture?.0035:0)
    optic.motion.start()
    const motion=!device.mobile&&(sky.quality>1||sky.quality===1&&p.drive&&speedChase)&&!sky.reduced&&!wasHigh?optic.motion:undefined
    if(motion&&p.drive&&garageFleet.car.visible){
      const body=garageFleet.choices[p.model]
      if(body?.parent===garageFleet.car){
        body.updateMatrix()
        motion.track(body,body.matrix,0,.93,1.62,2.27)
      }
    }
    beginGlass(!wasHigh&&sky.quality>0&&!sky.reduced&&(!device.mobile||seated),1-sky.light,p)
    fleet?.update(cam,optic.hidden,tracks.trace,motion,sky.reduced,streetBody,ui.paused?0:dt,load,sky.sun.castShadow&&!(sky.quality===0&&device.mobile))
    effects.update(p,ui.paused?0:dt,crashFx,slippery(sky.weather),traffic)
    // A device that had to reduce its frame gets the smallest set.
    farCars?.frame(ui.paused||referenceCapture?0:dt,p.x,p.z,farBudget(device,sky.reduced?0:sky.quality),ui.traffic&&!aerial)
    if(!(device.mobile&&budget.reliefLevel>=1&&!photo.active&&!referenceCapture&&(frames&1)===1))pedestrian?.passers.update(foot,cam)
    // Reference pictures are compared with photographs, so they stay without birds.
    if(!referenceCapture){
      const bdt=ui.paused?0:dt
      if(budget.relief.parts>0&&birdSkip){birdDt+=bdt;birdSkip=false}
      else{
        birds.frame(bdt+birdDt,cam,p,traffic.cars,foot.people,sky)
        birdDt=0
        birdSkip=budget.relief.parts>0
      }
    }
    if(!stagger||even)updatePorches(district.porches,cam.position,sky.light,district.shadowRevision)
    const ambientDt=breeze&&!calm&&!photo.active?dt:0
    sun.cloudTime=(sun.cloudTime+ambientDt)%256
    streetSpill(cam.position,traffic.cars,p,ambientDt,sky.quality>0&&!sky.reduced&&!wasHigh)
    if(!stagger||!even){const on=sky.quality>0&&!sky.reduced&&sky.sun.intensity>0;bounce.frame(cam.position,on?cam.position.y-world.height(cam.position.x,cam.position.z):0,sky.sun,sky.dir,on,district.pages.values(),district.shadowRevision)}
    // Keep transient players out of the cached window reflections.
    if(session)session.group.visible=false
    vessels.group.visible=smokes.group.visible=pastimes.group.visible=false
    // Map windows never sample the probes, and a pan would refresh them often.
    if(!wasHigh)glazing.refresh(mapFocus??cam.position,sky,district.queue.length===0&&!budget.reduced)
    if(session)session.group.visible=true
    vessels.group.visible=smokes.group.visible=pastimes.group.visible=true
    session?.frame(dt,now,!obscured,seeded,othersDrawn)
    clues.frame(now,p.x,p.z,session?.arrived()??0,renderer.info.programs?.length??0)
    swimmers(p,session?.swimmers??noSwimmers,pedestrian?.heading??p.yaw,ui.paused?0:dt,now,canvas.height)
    if(!stagger||!even){moveScenery(ui.paused?0:stagger?dt*2:dt,now*.001,p,sky.hour,cam.position);childTrain.frame(p,ui.paused?0:stagger?dt*2:dt,cam.position)}
    if(!stagger||even)shore.frame(cam,sky,now*.001,vessels.covered)
    // Let nearby streets arrive before looking for off-camera materials.
    // Leave the first two frames and the busy part of startup alone.
    const aerialFog=aerial>0&&scene.fog instanceof T.FogExp2?scene.fog:undefined
    const streetHaze=aerialFog?.density??0
    // Keep the active weather's street contrast at the map focus. Extra
    // camera altitude alone should not wash a neighbourhood out in dense fog.
    if(aerialFog&&mapFocus){
      const height=Math.max(0,cam.position.y-mapFocus.y)
      aerialFog.density*=80/Math.hypot(80,height)
    }
    // Behind a loading screen, a photo or a pause a wait is invisible and a gap is not.
    // Past buildingEnds a phone draws every finished shader and keeps leaving out
    // the rest. Forcing those all at once froze Safari for 14 seconds.
    shaders.active=rehearsal||mobileFast&&frames<opens||(mobileFast||!whole)&&frames>=opens&&!menu.open&&!ui.paused&&!photo.active&&!referenceCapture&&!document.hidden
    whole=false
    const hourBin=Math.floor(sky.hour*6),aerialOn=aerial>0
    if(cameraCut!==keyCut||sky.weather!==keyWeather||hourBin!==keyHour||photo.active!==keyPhoto||seated!==keySeated||ui.paused!==keyPaused||aerialOn!==keyAerial){
      keyCut=cameraCut;keyWeather=sky.weather;keyHour=hourBin;keyPhoto=photo.active;keySeated=seated;keyPaused=ui.paused;keyAerial=aerialOn
      frameKey=`${cameraCut}:${sky.weather}:${hourBin}:${photo.active}:${seated}:${ui.paused}:${aerialOn}`
    }
    temporalFrame.key=frameKey
    temporalFrame.seconds=elapsed
    temporalFrame.reduced=sky.reduced
    temporalFrame.seated=seated
    temporalFrame.blur=!sky.calm&&!photo.active&&!seated&&!ui.paused&&!reference&&!referenceCapture
    temporalFrame.high=wasHigh
    // The steady camera option also keeps the street sharp.
    temporalFrame.rush=p.drive&&speedChase&&!seated&&!photo.active&&!overlook?rushAt(p.speed):undefined
    temporalFrame.cut=cameraCut
    const restoreLight=warmLight(sky.lights[3])
    const pulse=fireworks?.light,ambient=sky.ambient,power=ambient.intensity
    if(pulse?.strength){
      ambientBefore.copy(ambient.color)
      ambient.color.lerp(pulse.colour,pulse.strength*.41)
      ambient.intensity+=pulse.strength*.58
    }
    const drawStart=performance.now();perf.beginDraw()
    try{draw(frames>=2&&!turnCompiling&&district.queue.length<=10&&!ui.paused&&!document.hidden?prepareTurn:undefined,temporalFrame)}
    finally{perf.endDraw();renderSec=(performance.now()-drawStart)/1000;restoreLight?.();if(pulse?.strength){ambient.color.copy(ambientBefore);ambient.intensity=power}}
    const spent=performance.now()-frameStart
    script=spent/1000
    if(active&&frames>=opens)pacer.record(spent,elapsed*1000)
    if(aerialFog)aerialFog.density=streetHaze
    if(rehearsal&&incomplete()){
      // Statistics keep the 94 % step; the screen moves from 92 to 97 as shaders start.
      progress(94,92+Math.floor(5*shaders.released))
      // Stop polling on context loss or past buildingEnds so a stalled
      // KHR_parallel_shader_compile driver cannot freeze #loading forever.
      const again=()=>{
        if(lost()){linkWait.end(shaders.waiting);return}
        const blocker=shaders.unmet?undefined:shaders.blocker
        if(blocker&&performance.now()<buildingEnds){
          linkWait.blocked(blocker,shaders.waiting)
          loadingTimer(again,8)
        }else{
          linkWait.redraw(shaders.waiting)
          nextFrame()
        }
      }
      again()
      return
    }
    linkWait.end(shaders.waiting)
    overlook?.drawn()
    // The WebGL back buffer is only readable before returning to the browser.
    replay?.capture?.(canvas)
    photo.finish(canvas)
    stats.frames=++frames;stats.dt=elapsed;stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles
    if(frames===1){
      turn.cityBuilt(performance.now()-bootStart)
      progress(95)
      releaseWarmup?.()
      releaseWarmup=undefined
      startup.drive?.finish()
      startup.drive?.shared?.release()
      startup.drive=undefined
      sky.releasePanorama()
    }
    if(frames===2&&life){
      if(mobileFast)progress(96)
      let timer:number|undefined
      void Promise.race([life,new Promise(resolve=>{timer=window.setTimeout(resolve,lifePatience)})]).then(()=>{
        clearTimeout(timer)
        // Draw the arrivals twice behind the picture, like the city itself.
        opens=frames+2
        last=performance.now()
        nextFrame()
      })
      return
    }
    if(frames===opens&&lobby&&!entered){
      // The city is ready before the player. Take the picked place and car and draw them behind the picture.
      const again=(more:number,patience:number)=>{
        opens=frames+more
        last=performance.now()
        buildingEnds=Math.max(buildingEnds,last+patience)
        nextFrame()
      }
      // Draw with the weather and the car picked so far: their shaders are then ready at the last button.
      const ahead=()=>{
        const {weather,car,colour=0}=lobby.wish
        if(!choosing)return false
        const sky=weather!==undefined&&weather!==tried.weather,other=car!==undefined&&(car!==tried.car||colour!==tried.colour)
        tried={weather,car,colour}
        if(sky)ui.setWeather(weather)
        // Only the last button saves the car.
        if(other){selectCar(player,car);player.coat=colour}
        return sky||other
      }
      void chosen(lobby.place).then(async()=>{
        if(await settle())return again(2,60_000)
        lobby.loaded();if(document.hidden)telemetry?.lobby('hidden')
        warmInLobby()
        let pick:Awaited<Lobby['ready']>|void
        do if(ahead())return again(2,60_000)
        while(!(pick=await chosen(Promise.race([lobby.ready,lobby.changed()]))))
        entered=true
        ui.takeCar(pick.car,pick.colour)
        ui.setNick(pick.nick)
        ui.setWeather(pick.weather,pick.hour)
        lobbyRide.picked=pick.ride
        // City transport arrives with the traffic. On phones that is after the opening.
        if(pick.ride)await lobbyRide.start()
        again(pick.ride?4:2,10_000)
      }).catch(failStartup)
      return
    }
    if(frames===opens){
      if(window.zpArrival){
        progress(98)
        const gl=renderer.getContext() as WebGL2RenderingContext
        const lighten=(cost:number)=>{const cut=graphicsPrefs.adaptive&&budget.startFor(cost);if(cut){sky.reduce(true);resize()}return cut}
        void pictureDrawn(gl,mobileFast).then(()=>device.mobile||params.has('qa')?undefined:gaugeStreet(gl,draw,lighten)).then(()=>{
          progress(100)
          // The flight ends over the avenue. Other places open straight from their picture.
          if(lobby&&!lobby.leave(!!lobbyRide.picked))window.zpArrival?.skip()
          return land()
        }).then(()=>{
          menuReady();telemetry?.ready(startup.began)
          startRevealWork()
          budget.pause()
          last=performance.now()
          requestAnimationFrame(render)
        }).catch(failStartup)
        return
      }
      progress(100)
      menuReady();telemetry?.ready(startup.began)
      startRevealWork()
      budget.pause()
    }
    nextFrame()
  }
  function firstFrame(now:number){try{render(now)}catch(error){failStartup(error)}}
  function nextFrame(){frames<opens?loadingFrame(firstFrame,entered&&frames+1===opens):requestAnimationFrame(render)}
  if(location.search.includes('qa'))Object.assign(window,{sim:{fireworks,party,rally,budget,replay,birds,fluff,frost,snowTrail,drifts,bounce,local,grass,loose,vessels,tracks,pastimes,traffic,trams,childTrain,get fleet(){return fleet},get farCars(){return farCars},foot,get passers(){return pedestrian?.passers},glazing,city,district,landmarkStream,world,player,ui,jump,cam,renderer,shaders,hidden:optic.hidden,stats,sky,resize,car:garageFleet.car,get walker(){return pedestrian},drink,smokes,games}})
  progress(92)
  nextFrame()
}
function failStartup(error:unknown){
  const blind=error instanceof NoGraphics
  telemetry?.fault(blind?'nowebgl':'startup',error)
  failed(error,blind?tr('Браузер не зміг запустити 3D-графіку. Повністю закрийте його й відкрийте знову. Якщо не допоможе, увімкніть апаратне прискорення в налаштуваннях браузера. '):undefined)
}
export function startGame(){void start().catch(failStartup)}

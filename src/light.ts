import {cloudLight,skyDay} from './skyLighting.ts'
import {cloudDeck,deckEnvironment} from './cloudDeck.ts'
import {mixLevels,turnShape,type SkyLevels} from './weatherTurn.ts'
import {carQuality} from './carFinish.ts'
import {setAvenueTime} from './clockHands.ts'
import {setShopTime} from './shopTime.ts'
import type {Player} from './motion.ts'
import {sunCascade,districtShadow,follow,squareContrast,sunShadow} from './sunCascade.ts'
import {ShadowCache} from './shadowCache.ts'
import {castsProxyShadows} from './shadowProxy.ts'
import {beamLevel,streetTime,updateLamps} from './lampGlow.ts'
import {beamPitch,dipped,dippedBeam} from './dippedBeam.ts'
import {vista} from './damba.ts'
import {aprilHaze} from './aprilPlan.ts'
import {setWindowLight} from "./buildings.ts"
import * as T from 'three'
import {random} from './geography.ts'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import sky from '../assets/sky.webp'
import radiance from '../assets/sky-light.hdr'
import {time} from './surface.ts'
import {damp,pools,rainfall,snowfall,falls,settleWetness,soak} from './wetness.ts'
import {Rain,type Shell} from './rain.ts'
import {winter} from './season.ts'
import {Snowfall} from './snowfall.ts'
import {nearbyRoofs,rainRule,roofed} from './snowShelter.ts'
import {holidaySnow,layoutSnow,snowRule} from './snowCover.ts'
import './snowLay.ts'
import {Lightning} from './storm.ts'
import {inCabin,inTram,vehicleShell} from './cabinMode.ts'
import {stormBolt} from './stormBolt.ts'
import {clearHaze,clearLighting,hazeByQuality,initialAtmosphere,lightingProfile,lightStops,sunDirection,weatherFogDensity} from './lightingProfile.ts'
import {AtmosphereLut} from './atmosphereLut.ts'
import {aerialShade,fleckLight,setFlecks} from './sunflecks.ts'
import {device,recovering} from './deviceProfile.ts'
import {PatientTextures} from './patientTextures.ts'
import {again} from './retry.ts'
// Fog of the street materials in flight. At a kilometre it matches highAir.
const highHaze=.00022
const openSky=new T.Color(0xa9b4bf),flashSky=new T.Color(0xc9d6f5)
// Until the sky decodes, Three has no PMREM for scene.environment and builds
// every lit material without it, then again with it. Boot waits for the image
// so the first frame compiles only the variants the game keeps using.
let skyLoaded=()=>{}
const skyImageReady=new Promise<void>(resolve=>skyLoaded=resolve)
// Three sizes the background cube by the image height and the PMREM cube by
// a quarter of its width, past the upload cap. A 4096 sky on a phone costs a
// 2048 cube, six 2048 depth buffers and two 1024 half-float cubes (350 MB).
// Resize before Three sizes either cube, using the same cap as the upload.
const skyLimit=device.textureSize
const skyMap=new PatientTextures().load(sky,texture=>{
  try{
    const image=texture.image as HTMLImageElement
    if(image.width>skyLimit){
      const canvas=document.createElement('canvas')
      canvas.width=skyLimit;canvas.height=Math.round(skyLimit*image.height/image.width)
      canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height)
      const resized:T.Texture=texture
      resized.image=canvas
      texture.needsUpdate=true
    }
  }finally{skyLoaded()}
},undefined,()=>skyLoaded())
// Wait before compiling either scene. A stable environment keeps the same
// material variants through startup, weather changes and adaptive quality.
let hdrEnvironment:T.DataTexture|undefined
const imageLighting=radiance&&!recovering?again(()=>new HDRLoader().loadAsync(radiance)).then(texture=>{
  texture.mapping=T.EquirectangularReflectionMapping
  hdrEnvironment=texture
  return texture
},()=>null):Promise.resolve(null)
export const skyReady=Promise.all([skyImageReady,imageLighting])
export class Atmosphere {
  sky=skyMap
  private renderer?:T.WebGLRenderer
  private dome?:T.Texture
  private cascade:ReturnType<typeof sunCascade>
  sun=new T.DirectionalLight()
  ambient=new T.HemisphereLight(0xe5eeff,0xc1b199,1.52)
  scene:T.Scene
  // Rain, splashes and lightning: everything a cached reflection must skip.
  drops=new T.Group()
  // Test pictures need the same drops however many random numbers came before.
  private rain=new (winter?Snowfall:Rain)(new URLSearchParams(globalThis.location?.search).has('qa')?random(7):Math.random)
  private eventFlakes?:Snowfall
  prepareNewYear(){
    if(!this.eventFlakes){
      this.eventFlakes=new Snowfall(random(2027))
      this.eventFlakes.group.visible=false
      this.drops.add(this.eventFlakes.group)
    }
    return this.eventFlakes
  }
  private savedWeather?:{hour:number;weather:string;wet:number[];nightHour:number;timeOnly:boolean}
  get beforeHoliday(){return this.savedWeather}
  /** A visual winter interlude without replacing the city or saving a preference. */
  newYear(active:boolean,manual=false){
    const wet=[damp,pools,rainfall,snowfall]
    if(active){
      if(!this.savedWeather){
        // A player who already has winter only asked to move the clock.
        this.savedWeather={hour:this.hour,weather:this.weather,wet:wet.map(u=>u.value),
          nightHour:manual&&this.light<.1?this.hour:0,timeOnly:manual&&winter}
        holidaySnow.value=1
        if(!this.savedWeather.timeOnly){
          for(const u of wet)u.value=0
          this.rain.group.visible=false
        }
      }
      const {nightHour,timeOnly,weather}=this.savedWeather
      const target=timeOnly?weather:'Clear'
      if(this.hour!==nightHour||this.weather!==target){
        this.hour=nightHour;this.weather=target;this.set()
      }
    }else if(this.savedWeather){
      const {hour,weather,wet:values}=this.savedWeather
      this.savedWeather=undefined
      holidaySnow.value=0
      if(this.eventFlakes)this.eventFlakes.group.visible=false
      this.hour=hour;this.weather=weather;this.set()
      wet.forEach((u,i)=>{u.value=values[i]})
    }
  }
  private bolt=stormBolt()
  lightning=new Lightning()
  // Frame-exact captures switch wetness at once and keep the sky quiet.
  steady=false
  // prefers-reduced-motion: one slow glow per strike instead of flicker.
  calm=false
  // The photo camera leaves the player, so his shelter does not apply to it.
  photo=false
  // Eased towards a downpour, so the wind does not turn in one frame.
  private squall=0
  private last=NaN
  private lit=false
  private rainTint=new T.Color()
  hour=initialAtmosphere.hour
  weather=initialAtmosphere.weather
  quality=recovering?0:1
  reduced=false
  reduce(value:boolean){
    if(value===this.reduced)return
    this.reduced=value
    this.shadowCache.reduced=value
    this.set(true)
  }
  dir=new T.Vector3()
  light=1
  // Strength of the screen-space light shafts in optics.ts.
  rays=0
  // Warm sunrise/sunset glow along the horizon toward the sun, in optics.ts.
  glow=0
  // Visible sun disc and corona in optics.ts, clear sky only.
  disc=0
  // How far the hour and weather dim an open street, for the exposure meter.
  stops=0
  // Share of clear air, whose haze optics.ts tints towards the sun.
  clearAir=1
  // The forecast on screen. It follows `weather` once a crossfade has ended,
  // so cached reflections are taken again only when the light has settled.
  look=this.weather
  private applied=this.weather
  private turn?:{from:SkyLevels,seconds:number}
  get turning(){return !!this.turn}
  private goal?:SkyLevels
  // The grey cloud layer replaces the panorama and its image lighting.
  private decked=false
  // Image lighting in the units of sky-light.hdr, whichever texture is up.
  private environmentLevel=0
  private profile=lightingProfile(this.hour,this.weather)
  // Precomputed 256x64 directional haze LUT; updated only in set() on hour/weather changes.
  private lut=new AtmosphereLut(this.hour,this.weather)
  get atmosphereLut(){return this.lut.texture}
  private shadowRevision=-1
  private nearShadowRevision=-1
  private actorsShown=false
  private lastBreeze=0
  private shadowCache=new ShadowCache()
  takeShadowMs(){return this.shadowCache.takeMs()}
  private readonly maxShadowMapSize:number
  headlights=new T.SpotLight(0xffefdb,0,dipped.reach,dipped.angle,dipped.penumbra,dipped.decay)
  lights=Array.from({length:4},()=>new T.PointLight(0xffc074,0,20,1.72))
  constructor(scene:T.Scene,maxShadowMapSize=4096){
    this.maxShadowMapSize=maxShadowMapSize
    dippedBeam()
    this.scene=scene
    this.sky.colorSpace=T.SRGBColorSpace;this.sky.mapping=T.EquirectangularReflectionMapping
    scene.background=this.sky;scene.environment=this.environment
    if(!hdrEnvironment)void imageLighting.then(texture=>{if(texture)scene.environment=this.environment})
    scene.add(this.headlights,this.headlights.target,...this.lights,this.ambient,this.sun,this.sun.target)
    this.cascade=sunCascade(scene)
    const shadow=this.sun.shadow
    shadow.autoUpdate=false
    shadow.normalBias=.025;shadow.bias=-.00021;shadow.radius=2.3
    castsProxyShadows(this.sun)
    this.drops.add(this.rain.group,this.bolt.mesh)
    scene.add(this.drops)
    this.set()
  }
  set(reduceOnly=false){
    const {scene,sun,hour,weather,quality}=this
    carQuality(quality)
    const shadowSize=sunShadow(quality,this.reduced,this.maxShadowMapSize)
    const shadowExtent=shadowSize===4096?88:49
    // Keep a single cached 1024 sun shadow on hardware `low` (desktop and
    // non-reduced phones) so streets stay grounded instead of flat/floating.
    // Software renderers clear scene.environment and skip low shadows.
    const nextCast=quality>0||(!recovering&&scene.environment!==null&&(!device.mobile||!this.reduced))
    const nearChanged=!reduceOnly||sun.shadow.mapSize.x!==shadowSize||sun.castShadow!==nextCast||!sun.shadow.map
    if(sun.shadow.mapSize.x!==shadowSize){
      sun.shadow.map?.dispose()
      sun.shadow.map=null
      this.shadowCache.dispose()
      sun.shadow.mapSize.set(shadowSize,shadowSize)
      Object.assign(sun.shadow.camera,{left:-shadowExtent,right:shadowExtent,bottom:-shadowExtent,top:shadowExtent,near:5,far:235})
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.needsUpdate=true
    }
    const cloud=weather!=='Clear'
    if(this.steady)settleWetness(weather)
    if(weather!==this.applied){
      this.applied=weather
      // Captures, and a forecast chosen before the first frame, switch at once.
      if(!this.steady&&!Number.isNaN(this.last)){
        this.turn={from:this.levels(),seconds:0}
        this.lut.hold()
      }
    }
    if(this.steady&&this.turn){this.turn=undefined;this.lut.blend(1,0)}
    if(!this.turn){this.look=weather;this.dress(cloud)}
    const profile=this.profile=lightingProfile(hour,weather)
    this.lut.update(hour,weather)
    const {altitude,day}=profile
    // The low preset draws straight to the screen, without the step in optics.ts
    // that keeps the ground of a town above black at night.
    if(quality===0)profile.ambient*=1+.4*(1-day)**2
    sunDirection(this.dir,profile)
    this.light=day
    // eye.key describes a clear day with thin haze. Night and cloudy streets
    // kept their haze, so they still meter 0.3 stops brighter than that
    // (lightStops already counts 0.05 of it for cloud).
    this.stops=lightStops(profile)+.3-(cloud?.05:.3)*day
    // Low sun gives the longest, warmest beams. A closed cloud layer, rain
    // and the reduced budget turn them off.
    const low=1-Math.min(1,Math.max(0,(altitude-.25)/.55))
    this.glow=this.reduced?0:profile.glow
    // Sunflecks need a sharp sun and its shadow map: clear weather, quality above 0.
    setFlecks(cloud||quality===0||this.reduced?0:day)
    fleckLight.sun.value.copy(this.dir)
    this.disc=cloud?0:1
    this.clearAir=cloud?0:1
    this.rays=this.reduced||falls(weather)?0:day*(weather==='Clear'?.8+.7*low:weather==='Mist'?.35:0)
    cloudLight.value=cloud?Math.min(1,day+profile.twilight*.6):0
    skyDay.value=day
    setWindowLight(day)
    streetTime(day)
    setAvenueTime(hour)
    setShopTime(hour,day)
    sun.color.copy(profile.sunColor)
    // Removing a shadow caster at sunset recompiles all receiving materials.
    // Retain its shader slot, but freeze the shadow map while the sun is off.
    sun.intensity=profile.sunIntensity
    sun.castShadow=nextCast
    if(nearChanged){
      sun.shadow.needsUpdate=sun.castShadow&&(day>0||!sun.shadow.map)
      this.shadowCache.dirty=true
    }
    // Keep the shadow light count fixed while driving. Removing a cascade
    // recompiles every receiver, causing a long stall on the first downgrade.
    const farSize=districtShadow(quality,false,this.maxShadowMapSize,device.mobile&&!recovering)
    this.cascade.set(sun,this.reduced?Math.min(farSize,1024):farSize,reduceOnly)
    // Sky bounce, ground bounce and haze share a time/weather profile.
    // Artificial lights retain their existing schedule as daylight fades.
    this.ambient.groundColor.copy(profile.groundColor)
    this.ambient.color.copy(profile.skyColor)
    this.ambient.intensity=profile.ambient
    this.environmentLevel=profile.environment
    this.showEnvironment()
    scene.backgroundIntensity=profile.background
    this.hangSky()
    scene.backgroundRotation.y=profile.angle-1.38
    scene.environmentRotation.y=scene.backgroundRotation.y
    scene.fog=new T.FogExp2(profile.fogColor.clone().multiply(profile.airTint),weatherFogDensity(quality,weather,profile.hazeScale)*(cloud?1:clearHaze(quality,day)))
    this.goal=this.levels()
  }
  private levels():SkyLevels{
    const {scene,ambient,sun}=this,fog=scene.fog as T.FogExp2
    return {
      sky:ambient.color.clone(),ground:ambient.groundColor.clone(),sun:sun.color.clone(),fog:fog.color.clone(),
      ambient:ambient.intensity,sunlight:sun.intensity,environment:this.environmentLevel,background:scene.backgroundIntensity,density:fog.density,
      disc:this.disc,rays:this.rays,glow:this.glow,stops:this.stops,clearAir:this.clearAir,flecks:fleckLight.strength.value,cloud:cloudLight.value
    }
  }
  private show(v:SkyLevels){
    const {scene,ambient,sun}=this,fog=scene.fog as T.FogExp2
    ambient.color.copy(v.sky);ambient.groundColor.copy(v.ground);sun.color.copy(v.sun);fog.color.copy(v.fog)
    ambient.intensity=v.ambient;sun.intensity=v.sunlight;this.environmentLevel=v.environment;scene.backgroundIntensity=v.background;fog.density=v.density
    this.disc=v.disc;this.rays=v.rays;this.glow=v.glow;this.stops=v.stops;this.clearAir=v.clearAir
    if(fleckLight.strength.value!==v.flecks)setFlecks(v.flecks)
    cloudLight.value=v.cloud
  }
  private dress(decked:boolean){
    if(decked===this.decked)return
    const {scene}=this,ours=scene.environment===this.environment
    this.decked=decked
    // A software renderer runs without image lighting. Leave that alone.
    if(ours)scene.environment=this.environment
    this.hangSky()
  }
  private showEnvironment(){
    this.scene.environmentIntensity=this.environmentLevel*(this.decked&&hdrEnvironment?deckEnvironment:1)
  }
  // The sky light of every preset. The panorama itself is a third brighter than
  // the measured radiance and only stands in for it on a retried phone.
  // A retried phone keeps it under cloud too: the deck has another size, and
  // every lit material would compile again.
  get environment():T.Texture{return hdrEnvironment?this.decked?cloudDeck():hdrEnvironment:this.sky}
  // Three would convert the panorama into the same cube, but with a depth
  // buffer on each face that nothing reads: 96 MB for the desktop sky.
  drawSky(renderer:T.WebGLRenderer){
    this.renderer=renderer
    this.hangSky()
  }
  private hangSky(){
    const {scene,sky,renderer}=this
    if(!renderer)return
    const img=sky.image as HTMLImageElement|undefined
    // Drawn as it is, the 512 x 256 deck needs a 256 cube, about 2 MB. Three
    // blurs a background through a chain of half-float maps instead.
    if(this.decked){
      scene.background=cloudDeck()
      return
    }
    const height=img?.height
    if(!this.dome&&height){
      // Exact 1:1 horizontal texel match to equirectangular width/4 (1024 desktop,
      // 128 phone) with mipmaps disabled since clear sky samples base level only.
      const face=Math.max(128,Math.floor((img?.width||height*2)/4))
      const cube=new T.WebGLCubeRenderTarget(face,{depthBuffer:false,generateMipmaps:false,minFilter:T.LinearFilter})
      this.dome=cube.fromEquirectangularTexture(renderer,sky).texture
    }
    scene.background=this.dome??sky
  }
  // The opening car reflects the panorama itself. Once it has left, only its
  // cube is drawn. Three uploads the panorama again if the weather needs it.
  releasePanorama(){
    const {scene,sky}=this
    if(this.dome&&scene.background!==sky&&scene.environment!==sky)sky.dispose()
  }
  // Moving actors are redrawn over cached static shadows every frame.
  cacheShadows(renderer:T.WebGLRenderer,actors:T.Object3D[]){
    this.shadowCache.install(renderer,this.sun,this.cascade.shadow,actors)
    // A fence drawn before its alpha map arrived cast a solid shadow.
    const manager=T.DefaultLoadingManager,loaded=manager.onLoad
    manager.onLoad=()=>{loaded?.();this.shadowCache.dirty=true;this.sun.shadow.needsUpdate=this.sun.castShadow&&this.light>0||this.sun.shadow.needsUpdate}
  }
  // Share of the ground haze left behind while climbing, 0 on the street.
  aloft=0
  // Recompute from the base every frame. Both the bridge and the river can
  // request a clear view, so take the clearer one without compounding them.
  shoreHaze(weight:number){
    if(!(this.scene.fog instanceof T.FogExp2))return
    const density=hazeByQuality[this.quality]*(1-.822*weight)
    if(this.weather==='Overcast')this.scene.fog.density=density
    if(this.weather==='Clear'&&weight>0)this.scene.fog.density=Math.min(this.scene.fog.density,density)
    if(this.aloft&&(this.weather==='Clear'||this.weather==='Overcast'))
      this.scene.fog.density=Math.min(this.scene.fog.density,hazeByQuality[this.quality]**(1-this.aloft)*highHaze**this.aloft)
    if(this.turn){
      const {from,seconds}=this.turn
      this.scene.fog.density=T.MathUtils.lerp(from.density,this.scene.fog.density,turnShape(seconds).share)
    }
  }
  frame(p:T.Vector3,t:number,driver:Player,tilt:number,lamps:T.Vector3[],streamRevision=0,actorVisible=false,settled=true,breeze=false,lens=62,groundFocus=p,nearRevision=streamRevision){
    // Mix from the full new forecast, not from the previous frame's mixture.
    if(this.turn&&this.goal)this.show(this.goal)
    if(this.weather==='Clear'&&this.scene.fog instanceof T.FogExp2){
      const haze=aprilHaze(groundFocus.x,groundFocus.z)
      const lighting=clearLighting(this.profile,squareContrast(haze))
      // Keep the low end of the 171A street front legible against the
      // sunlit 214 wing without erasing the twilight profile every frame.
      this.scene.fog.density=hazeByQuality[this.quality]*clearHaze(this.quality,this.profile.day)*this.profile.hazeScale*haze*(1-.827*vista(groundFocus.x,groundFocus.z))
      this.scene.fog.color.copy(this.profile.fogColor).lerp(openSky,lighting.exposure).multiply(this.profile.airTint)
      this.scene.backgroundIntensity=lighting.background
      this.environmentLevel=lighting.environment
      this.ambient.intensity=lighting.ambient
    }
    // Spotlight follows the bumper. Camera orbit and wall clearance
    // must never move the beam, even when the car becomes hidden.
    const {drive,x:cx,y:cy,z:cz,yaw}=driver
    this.headlights.intensity=drive?beamLevel(1-this.light)*(1+.09*damp.value)*dipped.power:0
    if(this.headlights.intensity){
      const pitch=beamPitch(tilt,driver.dive??0)
      this.headlights.position.set(cx+Math.sin(yaw)*2.15,cy+.71+pitch*2.15,cz-Math.cos(yaw)*2.15)
      this.headlights.target.position.set(cx+Math.sin(yaw)*15,cy+.71-15*dipped.drop+pitch*15,cz-Math.cos(yaw)*15)
    }
    // Keep the light count stable. Recompiling all materials every time a new
    // block streams in would otherwise cause a hitch on night drives.
    updateLamps(this.lights,lamps,groundFocus,1-this.light)
    time.value=t
    if(winter)aerialShade(p.y-driver.world.height(p.x,p.z))
    fleckLight.clock.value=t
    const target=this.sun.target.position
    // Snap shadow coverage to a fixed grid instead of crawling across the façade.
    // During live driving, widen the grid with hysteresis so static shadow maps
    // rebuild ~3x less often while staying well inside the 49/88 m near frustum;
    // reference/QA views stay on the exact 6 m grid for pixel-stable captures.
    const grid=this.steady?6:this.sun.shadow.mapSize.x===4096?16:this.reduced||this.quality===0?24:12
    const rise=this.steady?3:6
    const hold=!this.steady&&!this.shadowCache.dirty&&nearRevision===this.nearShadowRevision&&!!this.sun.shadow.map
    const x=follow(groundFocus.x,target.x,grid,hold),y=follow(groundFocus.y,target.y,rise,hold),z=follow(groundFocus.z,target.z,grid,hold)
    // Visible actors can animate while stationary. Keep one dirty frame
    // after switching to first person to erase their last shadow. Leaves
    // follow the breeze at a lower cadence than the actors.
    const sway=breeze&&!this.reduced&&this.quality>0&&t-this.lastBreeze>=.125
    const moved=nearRevision!==this.nearShadowRevision||x!==target.x||y!==target.y||z!==target.z
    this.shadowCache.gradualNear=!this.steady
    this.shadowCache.nearRevision=nearRevision
    if(moved)this.shadowCache.dirty=true
    if(moved||sway){this.shadowCache.stirred=true;this.lastBreeze=t}
    // Mobile `low` keeps the cached static building/tree shadow without
    // per-frame actor redraws (cars already have contact shadow stamps).
    const needActors=!(this.quality===0&&device.mobile)&&(actorVisible||this.actorsShown)
    if(needActors||moved||sway||this.shadowCache.pending)
      this.sun.shadow.needsUpdate=this.sun.castShadow&&(this.light>0||!this.sun.shadow.map)
    this.actorsShown=actorVisible
    this.shadowRevision=streamRevision
    this.nearShadowRevision=nearRevision
    target.set(x,y,z)
    this.sun.position.copy(target).addScaledVector(this.dir,115)
    this.cascade.frame(groundFocus,this.dir,streamRevision,settled,this.steady,this.reduced)
    this.weatherFrame(p,t,driver,lens,breeze)
  }
  private readonly floor=(x:number,z:number)=>{
    const {world,y}=this.driver!
    if(world.wall(x,z,.08,y))return
    const ground=world.ground(x,z,y)
    return roofed(x,ground,z)?undefined:ground
  }
  private driver?:Player
  private weatherFrame(eye:T.Vector3,t:number,driver:Player,lens:number,breeze:boolean){
    const {scene,weather,profile}=this
    // Real time, also on slow devices; a hidden tab counts as one second.
    const dt=Number.isNaN(this.last)?0:Math.min(1,Math.max(0,t-this.last))
    this.last=t;this.driver=driver
    if(!this.steady&&!this.savedWeather)soak(dt,weather)
    const storm=weather==='Storm'
    this.squall=this.steady?Number(storm):this.squall+(Number(storm)-this.squall)*(1-Math.exp(-dt*.5))
    this.lightning.frame(dt,!winter&&storm&&breeze&&!this.steady,this.calm)
    const {flash}=this.lightning
    // Lift the fill, sky and haze together. No light is added or removed,
    // so a strike never recompiles a material.
    if(flash||this.lit){
      this.lit=flash>0
      if(weather!=='Clear'){
        this.ambient.intensity=profile.ambient+flash*2.1
        this.environmentLevel=profile.environment+flash*.42
        scene.backgroundIntensity=profile.background+flash*.95
        if(scene.fog)(scene.fog as T.FogExp2).color.copy(profile.fogColor).lerp(flashSky,flash*.62)
      }
    }
    if(this.turn)this.advanceTurn(dt)
    this.showEnvironment()
    const {struck}=this.lightning
    if(struck){this.bolt.strike(struck,eye);this.lightning.struck=undefined}
    this.bolt.frame(flash)
    const sheltered=!this.photo&&(driver.belowStreet||driver.inClub||!!driver.passage)
    if(winter||this.savedWeather||snowRule.value[0])layoutSnow(sheltered,!this.photo&&(!!driver.trip&&(!driver.trip.tram||inTram(driver.trip.tram))||inCabin(driver,false)),nearbyRoofs(driver.world.rooms,eye.x,eye.z,driver.world),this.reduced)
    // Summer rain needs the same roofs, but must not touch the snow rule.
    else if(rainfall.value>.01)rainRule.value[2]=nearbyRoofs(driver.world.rooms,eye.x,eye.z,driver.world)
    // As bright as the sky a drop refracts: it shows against crowns and walls
    // and melts into the clouds. City glow keeps drops readable at night.
    this.rainTint.copy(profile.fogColor).multiplyScalar(.5+.62*this.light).lerp(flashSky,.2*(1-this.light)).lerp(flashSky,flash*.6)
    const shell=this.photo?undefined:vehicleShell(driver,this.cabin)
    if(this.savedWeather&&!this.savedWeather.timeOnly){
      this.rain.group.visible=false
      this.prepareNewYear().frame(eye,t,dt,this.quality,0,this.rainTint,.72,this.lights,sheltered,lens,shell,undefined,.36)
    }else this.rain.frame(eye,t,dt,this.quality,this.squall,this.rainTint,.34+.2*this.light+.2*flash,
      this.lights,sheltered,lens,shell,this.floor)
  }
  private advanceTurn(dt:number){
    const turn=this.turn!
    turn.seconds+=dt
    const {share,veil,swapped,done}=turnShape(turn.seconds)
    const decked=this.weather!=='Clear',crossing=this.look==='Clear'||!decked
    if(swapped)this.dress(decked)
    this.lut.blend(done?1:share,crossing?veil:0)
    if(done){this.turn=undefined;this.look=this.weather;return}
    // shoreHaze sets the density after this, so it is mixed there.
    const {density}=this.scene.fog as T.FogExp2
    this.show({...mixLevels(turn.from,this.levels(),share),density})
  }
  private cabin:Shell={x:0,y:0,z:0,yaw:0,half:1.3,length:3.4}
}

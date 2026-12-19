import {setAvenueTime} from './clockHands.ts'
import type {Player} from './motion.ts'
import {sunCascade,districtShadow,squareContrast,sunShadow} from './sunCascade.ts'
import {ShadowCache} from './shadowCache.ts'
import {castsProxyShadows} from './shadowProxy.ts'
import {device} from './deviceProfile.ts'
import {streetTime,updateLamps} from './lampGlow.ts'
import {carReflections} from './vehicle.ts'
import {vista} from './damba.ts'
import {aprilHaze} from './aprilPlan.ts'
import {setWindowLight} from "./buildings.ts"
import * as T from 'three'
import {SkyAtmosphere,skyReady} from './skyAtmosphere.ts'
import {damp,time} from './surface.ts'
import {clearLighting,lightingProfile} from './lightingProfile.ts'
export {skyReady}
const openSky=new T.Color(0xa2b7cc)
const baseHaze=[.0044,.00285,.00215]
export class Atmosphere {
  private readonly renderer?:T.WebGLRenderer
  private readonly dome?:SkyAtmosphere
  private cascade:ReturnType<typeof sunCascade>
  sun=new T.DirectionalLight()
  ambient=new T.HemisphereLight(0xe5eeff,0xc1b199,1.52)
  scene:T.Scene
  drops:T.LineSegments
  hour=8
  weather='Clear'
  quality=1
  reduced=false
  reduce(value:boolean){
    if(value===this.reduced)return
    this.reduced=value
    this.set()
  }
  dir=new T.Vector3()
  light=1
  private profile=lightingProfile(this.hour,this.weather)
  private shadowRevision=-1
  private actorsShown=false
  private fastShadowTick=0
  private shadowCache=new ShadowCache()
  private readonly maxShadowMapSize:number
  headlights=new T.SpotLight(0xffefdb,0,64,.57,.84,1.38)
  lights=Array.from({length:4},()=>new T.PointLight(0xffc074,0,24,1.68))
  constructor(scene:T.Scene,maxShadowMapSize=4096,renderer?:T.WebGLRenderer){
    this.maxShadowMapSize=maxShadowMapSize
    this.scene=scene
    this.renderer=renderer
    if(renderer)this.dome=new SkyAtmosphere(renderer,maxShadowMapSize>=4096?512:256)
    scene.add(this.headlights,this.headlights.target,...this.lights,this.ambient,this.sun,this.sun.target)
    this.cascade=sunCascade(scene)
    const shadow=this.sun.shadow
    shadow.autoUpdate=false
    shadow.normalBias=.022;shadow.bias=-.00019;shadow.radius=2.1
    castsProxyShadows(this.sun)
    // GPU-animated rain streaks (zero per-frame CPU buffer uploads).
    const vertices:number[]=[]
    const phases:number[]=[]
    for(let j=0;j<2600;j++){
      const x=Math.random()*38-19,y=Math.random()*25,z=Math.random()*38-19
      const phase=Math.random()*25
      vertices.push(x,y,z,x-.085,y+.48,z)
      phases.push(phase,phase)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('rainPhase',new T.Float32BufferAttribute(phases,1))
    const dropMat=new T.LineBasicMaterial({color:0xcfe8f7,transparent:true,opacity:.48,depthWrite:false})
    dropMat.onBeforeCompile=s=>{
      s.uniforms.rainClock=time
      s.vertexShader='attribute float rainPhase;\nuniform float rainClock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float fallOffset=mod(rainPhase-rainClock*15.5,25.);
        transformed.y=mod(transformed.y+fallOffset,25.);`)
    }
    this.drops=new T.LineSegments(geo,dropMat)
    scene.add(this.drops)
    this.set()
  }
  set(){
    const {scene,sun,hour,weather,quality}=this
    const shadowSize=sunShadow(quality,this.reduced,this.maxShadowMapSize)
    const shadowExtent=shadowSize===4096?88:49
    if(sun.shadow.mapSize.x!==shadowSize){
      sun.shadow.map?.dispose()
      sun.shadow.map=null
      this.shadowCache.dispose()
      sun.shadow.mapSize.set(shadowSize,shadowSize)
      Object.assign(sun.shadow.camera,{left:-shadowExtent,right:shadowExtent,bottom:-shadowExtent,top:shadowExtent,near:5,far:235})
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.needsUpdate=true
    }
    const wet=weather==='Rain',cloud=weather!=='Clear'
    damp.value=wet?1:0
    const profile=this.profile=lightingProfile(hour,weather)
    const {angle:a,altitude,day}=profile
    this.dir.set(Math.cos(a),altitude*.96,.76*altitude-.28).normalize()
    this.light=day
    setWindowLight(day)
    streetTime(day)
    setAvenueTime(hour)
    sun.color.copy(profile.sunColor)
    // Removing a shadow caster at sunset recompiles all receiving materials.
    // Retain its shader slot, but freeze the shadow map while the sun is off.
    // Strong sunlit-to-shade contrast gives buildings, streets and foliage crisp 3D depth.
    sun.intensity=(cloud?.76:4.45)*day
    sun.castShadow=quality>0
    sun.shadow.needsUpdate=sun.castShadow&&(day>0||!sun.shadow.map)
    this.shadowCache.dirty=true
    // Keep the shadow light count fixed while driving. Removing a cascade
    // recompiles every receiver, causing a long stall on the first downgrade.
    const farSize=districtShadow(quality,false,this.maxShadowMapSize,device.mobile)
    this.cascade.set(sun,this.reduced?Math.min(farSize,1024):farSize)
    // Sky bounce, ground bounce and haze share a time/weather profile.
    // Artificial lights retain their existing schedule as daylight fades.
    this.ambient.groundColor.copy(profile.groundColor)
    this.ambient.color.copy(profile.skyColor)
    if(!cloud&&day>0){
      this.ambient.color.lerp(new T.Color(0x7fb0ef),.36*day)
      this.ambient.groundColor.lerp(new T.Color(0xb89b79),.28*day)
    }
    const clearFill=cloud?1:1-.44*day
    this.ambient.intensity=profile.ambient*clearFill
    scene.environmentIntensity=profile.environment*(cloud?.95:1.18)
    scene.backgroundIntensity=1
    scene.backgroundBlurriness=0
    scene.backgroundRotation.y=0
    if(this.dome&&this.renderer){
      this.dome.update(this.renderer,hour,weather,a,this.dir,profile.sunColor,profile.fogColor,profile.groundColor,day,profile.twilight)
      scene.background=this.dome.background
      scene.environment=this.dome.environment
      carReflections(this.dome.environment,Math.max(.24,profile.background*.88),0)
    }
    scene.fog=new T.FogExp2(profile.fogColor.clone(),weather==='Mist'?.0125:wet?.0058:baseHaze[quality]*profile.hazeScale)
    this.drops.visible=wet
  }
  // Moving actors are redrawn over cached static shadows every frame.
  cacheShadows(renderer:T.WebGLRenderer,actors:T.Object3D[]){
    this.shadowCache.install(renderer,this.sun,actors)
  }
  // Recompute from the base every frame. Both the bridge and the river can
  // request a clear view, so take the clearer one without compounding them.
  shoreHaze(weight:number){
    if(!(this.scene.fog instanceof T.FogExp2))return
    const density=baseHaze[this.quality]*(1-.822*weight)
    if(this.weather==='Overcast')this.scene.fog.density=density
    if(this.weather==='Clear'&&weight>0)this.scene.fog.density=Math.min(this.scene.fog.density,density)
  }
  frame(p:T.Vector3,t:number,driver:Player,tilt:number,lamps:T.Vector3[],streamRevision=0,actorVisible=false,settled=true,farRevision=streamRevision,fast=false){
    if(this.weather==='Clear'&&this.scene.fog instanceof T.FogExp2){
      const haze=aprilHaze(p.x,p.z)
      const lighting=clearLighting(this.profile,squareContrast(haze))
      // Keep the low end of the 171A street front legible against the
      // sunlit 214 wing without erasing the twilight profile every frame.
      this.scene.fog.density=baseHaze[this.quality]*this.profile.hazeScale*haze*(1-.827*vista(p.x,p.z))
      this.scene.fog.color.copy(this.profile.fogColor).lerp(openSky,lighting.exposure)
      this.scene.backgroundIntensity=1
      this.scene.environmentIntensity=lighting.environment*1.18
      this.ambient.intensity=lighting.ambient*(1-.44*this.profile.day)
    }
    // Spotlight follows the bumper. Camera orbit and wall clearance
    // must never move the beam, even when the car becomes hidden.
    const {drive,x:cx,y:cy,z:cz,yaw}=driver
    this.headlights.intensity=drive?(1-this.light)*49+5*damp.value:0
    if(this.headlights.intensity){
      this.headlights.position.set(cx+Math.sin(yaw)*2.15,cy+.71+tilt*2.15,cz-Math.cos(yaw)*2.15)
      this.headlights.target.position.set(cx+Math.sin(yaw)*15,cy-.12+tilt*15,cz-Math.cos(yaw)*15)
    }
    // Keep the light count stable. Recompiling all materials every time a new
    // block streams in would otherwise cause a hitch on night drives.
    updateLamps(this.lights,lamps,p,1-this.light)
    time.value=t
    const target=this.sun.target.position
    // Snap shadow coverage to a fixed grid instead of crawling across the façade.
    // Widen the snap step while driving fast to halve static shadow rebuilds.
    const snap=fast?12:6
    const x=Math.round(p.x/snap)*snap,y=Math.round(p.y/3)*3,z=Math.round(p.z/snap)*snap
    // Visible actors can animate while stationary. Keep one dirty frame
    // after switching to first person to erase their last shadow. Only
    // streaming and the grid snap invalidate the cached static casters.
    const moved=streamRevision!==this.shadowRevision||x!==target.x||y!==target.y||z!==target.z
    if(moved)this.shadowCache.dirty=true
    // On 4096 shadow maps, blitting 64 MB of depth every frame while driving fast
    // costs ~17 ms GPU. Refresh actor-only shadows on alternate frames at speed;
    // static snap/stream moves and slow/stopped views still update immediately.
    // Tiled phone GPUs pay for the same copy and depth pass at 1024.
    const actorStep=!fast||!device.mobile&&this.sun.shadow.mapSize.x<4096||++this.fastShadowTick%2===0
    if(moved||(actorVisible||this.actorsShown)&&actorStep)
      this.sun.shadow.needsUpdate=this.sun.castShadow&&(this.light>0||!this.sun.shadow.map)
    this.actorsShown=actorVisible
    this.shadowRevision=streamRevision
    target.set(x,y,z)
    this.sun.position.copy(target).addScaledVector(this.dir,115)
    this.cascade.frame(p,this.dir,farRevision,settled)
    if(this.drops.visible){
      this.drops.position.set(p.x,p.y-8,p.z)
    }
  }
}

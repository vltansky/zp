import {skyDay} from './skyLighting.ts'
import {carQuality} from './carFinish.ts'
import {setAvenueTime} from './clockHands.ts'
import type {Player} from './motion.ts'
import {sunCascade,districtShadow,squareContrast,sunShadow} from './sunCascade.ts'
import {ShadowCache} from './shadowCache.ts'
import {castsProxyShadows} from './shadowProxy.ts'
import {streetTime,updateLamps} from './lampGlow.ts'
import {vista} from './damba.ts'
import {aprilHaze} from './aprilPlan.ts'
import {setWindowLight} from "./buildings.ts"
import * as T from 'three'
import sky from '../assets/sky.webp'
import {damp,time} from './surface.ts'
import {clearLighting,lightingProfile} from './lightingProfile.ts'
import {fleckLight,setFlecks} from './sunflecks.ts'
import {device,recovering} from './deviceProfile.ts'
const openSky=new T.Color(0xbab4a6)
const baseHaze=[.0051,.00337,.00255]
// Until the sky decodes, Three has no PMREM for scene.environment and builds
// every lit material without it, then again with it. Boot waits for the image
// so the first frame compiles only the variants the game keeps using.
let skyLoaded=()=>{}
export const skyReady=new Promise<void>(resolve=>skyLoaded=resolve)
// Three sizes the background cube by the image height and the PMREM cube by
// a quarter of its width, past the upload cap. A 4096 sky on a phone costs a
// 2048 cube, six 2048 depth buffers and two 1024 half-float cubes (350 MB).
// Resize before Three sizes either cube, using the same cap as the upload.
const skyLimit=device.textureSize
const skyMap=new T.TextureLoader().load(sky,texture=>{
  const image=texture.image as HTMLImageElement
  if(image.width>skyLimit){
    const canvas=document.createElement('canvas')
    canvas.width=skyLimit;canvas.height=Math.round(skyLimit*image.height/image.width)
    canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height)
    const resized:T.Texture=texture
    resized.image=canvas
    texture.needsUpdate=true
  }
  skyLoaded()
},undefined,()=>skyLoaded())
export class Atmosphere {
  sky=skyMap
  private cascade:ReturnType<typeof sunCascade>
  sun=new T.DirectionalLight()
  ambient=new T.HemisphereLight(0xe5eeff,0xc1b199,1.52)
  scene:T.Scene
  drops:T.LineSegments
  hour=8
  weather='Clear'
  quality=recovering?0:1
  reduced=false
  reduce(value:boolean){
    if(value===this.reduced)return
    this.reduced=value
    this.set()
  }
  dir=new T.Vector3()
  light=1
  // Strength of the screen-space light shafts in optics.ts.
  rays=0
  // Warm sunrise/sunset glow along the horizon toward the sun, in optics.ts.
  glow=0
  // Visible sun disc and corona in optics.ts: full in clear sky, a faint
  // bright patch through overcast, hidden by mist and rain.
  disc=0
  private profile=lightingProfile(this.hour,this.weather)
  private shadowRevision=-1
  private actorsShown=false
  private lastBreeze=0
  private shadowCache=new ShadowCache()
  private readonly maxShadowMapSize:number
  headlights=new T.SpotLight(0xffefdb,0,64,.57,.84,1.38)
  lights=Array.from({length:4},()=>new T.PointLight(0xffc074,0,20,1.72))
  constructor(scene:T.Scene,maxShadowMapSize=4096){
    this.maxShadowMapSize=maxShadowMapSize
    this.scene=scene
    this.sky.colorSpace=T.SRGBColorSpace;this.sky.mapping=T.EquirectangularReflectionMapping
    scene.background=this.sky;scene.environment=this.sky
    scene.add(this.headlights,this.headlights.target,...this.lights,this.ambient,this.sun,this.sun.target)
    this.cascade=sunCascade(scene)
    const shadow=this.sun.shadow
    shadow.autoUpdate=false
    shadow.normalBias=.025;shadow.bias=-.00021;shadow.radius=2.3
    castsProxyShadows(this.sun)
    const vertices=[]
    for(let j=0;j<2200;j++){
      const x=Math.random()*36-18,y=Math.random()*25,z=Math.random()*36-18
      vertices.push(x,y,z,x-.075,y+.43,z)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    this.drops=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xcbe7f5,transparent:true,opacity:.45,depthWrite:false}))
    scene.add(this.drops)
    this.set()
  }
  set(){
    const {scene,sun,hour,weather,quality}=this
    carQuality(quality)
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
    // Low sun gives the longest, warmest beams. Overcast keeps a faint
    // glow through thin cloud; rain and the reduced budget turn them off.
    const low=1-Math.min(1,Math.max(0,(altitude-.25)/.55))
    this.glow=this.reduced?0:profile.glow
    // Sunflecks need a sharp sun and its shadow map: clear weather, quality above 0.
    setFlecks(cloud||quality===0||this.reduced?0:day)
    fleckLight.sun.value.copy(this.dir)
    this.disc=weather==='Clear'?1:weather==='Overcast'?.25:0
    this.rays=this.reduced||wet?0:day*(weather==='Clear'?.8+.7*low:weather==='Mist'?.35:.18)
    skyDay.value=day
    setWindowLight(day)
    streetTime(day)
    setAvenueTime(hour)
    sun.color.copy(profile.sunColor)
    // Removing a shadow caster at sunset recompiles all receiving materials.
    // Retain its shader slot, but freeze the shadow map while the sun is off.
    sun.intensity=(cloud?.63:3.9)*day
    sun.castShadow=quality>0
    sun.shadow.needsUpdate=sun.castShadow&&(day>0||!sun.shadow.map)
    this.shadowCache.dirty=true
    // Keep the shadow light count fixed while driving. Removing a cascade
    // recompiles every receiver, causing a long stall on the first downgrade.
    const farSize=districtShadow(quality,false,this.maxShadowMapSize)
    this.cascade.set(sun,this.reduced?Math.min(farSize,1024):farSize)
    // Sky bounce, ground bounce and haze share a time/weather profile.
    // Artificial lights retain their existing schedule as daylight fades.
    this.ambient.groundColor.copy(profile.groundColor)
    this.ambient.color.copy(profile.skyColor)
    this.ambient.intensity=profile.ambient
    scene.environmentIntensity=profile.environment
    scene.backgroundIntensity=profile.background
    scene.backgroundBlurriness=cloud?.32:0
    scene.backgroundRotation.y=a-1.38
    scene.fog=new T.FogExp2(profile.fogColor.clone().multiply(profile.airTint),weather==='Mist'?.013:wet?.0063:baseHaze[quality]*profile.hazeScale)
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
  frame(p:T.Vector3,t:number,driver:Player,tilt:number,lamps:T.Vector3[],streamRevision=0,actorVisible=false,settled=true,breeze=false){
    if(this.weather==='Clear'&&this.scene.fog instanceof T.FogExp2){
      const haze=aprilHaze(p.x,p.z)
      const lighting=clearLighting(this.profile,squareContrast(haze))
      // Keep the low end of the 171A street front legible against the
      // sunlit 214 wing without erasing the twilight profile every frame.
      this.scene.fog.density=baseHaze[this.quality]*this.profile.hazeScale*haze*(1-.827*vista(p.x,p.z))
      this.scene.fog.color.copy(this.profile.fogColor).lerp(openSky,lighting.exposure).multiply(this.profile.airTint)
      this.scene.backgroundIntensity=lighting.background
      this.scene.environmentIntensity=lighting.environment
      this.ambient.intensity=lighting.ambient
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
    fleckLight.clock.value=t
    const target=this.sun.target.position
    // Snap shadow coverage to a fixed grid instead of crawling across the façade.
    const x=Math.round(p.x/6)*6,y=Math.round(p.y/3)*3,z=Math.round(p.z/6)*6
    // Visible actors can animate while stationary. Keep one dirty frame
    // after switching to first person to erase their last shadow. The near
    // depth cache includes leaves. Refresh at a lower cadence than actor
    // shadows to follow the breeze without redrawing the city every frame.
    const sway=breeze&&!this.reduced&&t-this.lastBreeze>=.125
    const moved=streamRevision!==this.shadowRevision||x!==target.x||y!==target.y||z!==target.z
    if(moved||sway){this.shadowCache.dirty=true;this.lastBreeze=t}
    if(actorVisible||this.actorsShown||moved||sway)
      this.sun.shadow.needsUpdate=this.sun.castShadow&&(this.light>0||!this.sun.shadow.map)
    this.actorsShown=actorVisible
    this.shadowRevision=streamRevision
    target.set(x,y,z)
    this.sun.position.copy(target).addScaledVector(this.dir,115)
    this.cascade.frame(p,this.dir,streamRevision,settled)
    if(this.drops.visible){
      this.drops.position.set(p.x,p.y-8,p.z)
      const attr=this.drops.geometry.attributes.position
      for(let i=0;i<attr.count;i+=2){
        const y=(i*35.473+25000-t*13)%25
        attr.setY(i,y);attr.setY(i+1,y+.43)
      }
      attr.needsUpdate=true
    }
  }
}
